const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const { EJSON } = require("bson");

const Instrument = require("./src/models/Instrument");
const Project = require("./src/models/Project");
const Article = require("./src/models/Article");

const backupRoot = "C:\\LabSphere\\backups";

function normalize(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function flatten(value) {
  if (value == null) return "";
  if (Array.isArray(value)) return value.map(flatten).join(" ");
  if (typeof value === "object") {
    return Object.entries(value)
      .filter(([key]) => !["_id", "__v", "createdAt", "updatedAt"].includes(key))
      .map(([, item]) => flatten(item))
      .join(" ");
  }
  return String(value);
}

function explicitlyMentions(recordText, instrumentName) {
  const phrase = normalize(instrumentName);
  const text = " " + normalize(recordText) + " ";

  if (phrase.length < 3) return false;
  return text.includes(" " + phrase + " ");
}

function validateReferenceArray(Model, field) {
  const schemaPath = Model.schema.path(field);

  if (!schemaPath || schemaPath.instance !== "Array") {
    throw new Error(Model.modelName + "." + field + " is not an array field.");
  }

  const caster = schemaPath.caster || schemaPath.$embeddedSchemaType;
  const type = caster?.instance;

  if (type !== "ObjectId" && type !== "String") {
    throw new Error(
      "Unsupported relationship type: " + Model.modelName + "." + field +
      " (" + type + "). No records changed."
    );
  }

  return type;
}

function referenceValue(Model, field, id) {
  const type = validateReferenceArray(Model, field);
  return type === "String" ? String(id) : new mongoose.Types.ObjectId(String(id));
}

async function main() {
  let connected = false;
  let backupDir = null;

  try {
    await mongoose.connect("mongodb://127.0.0.1:27017/labsphere");
    connected = true;

    const [instruments, projects, articles] = await Promise.all([
      Instrument.find({ isPublished: true }).lean(),
      Project.find({ isPublished: true }).lean(),
      Article.find({ isPublished: true }).lean()
    ]);

    console.log("Published records:", {
      instruments: instruments.length,
      projects: projects.length,
      articles: articles.length
    });

    if (
      instruments.length !== 50 ||
      projects.length !== 129 ||
      articles.length !== 100
    ) {
      throw new Error("Catalogue counts differ from the expected values. No records changed.");
    }

    validateReferenceArray(Instrument, "relatedProjects");
    validateReferenceArray(Instrument, "relatedArticles");
    validateReferenceArray(Project, "relatedInstruments");
    validateReferenceArray(Article, "relatedInstruments");

    const projectMatches = [];
    const articleMatches = [];

    for (const instrument of instruments) {
      const name = instrument.name || "";
      if (!normalize(name)) continue;

      for (const project of projects) {
        const searchableText = [
          project.title,
          project.description,
          project.aim,
          project.principle,
          project.methodology,
          project.procedureSteps,
          project.instruments,
          project.instrumentGuides,
          project.materials,
          project.reagentDetails,
          project.tags
        ].map(flatten).join(" ");

        if (explicitlyMentions(searchableText, name)) {
          projectMatches.push({ instrument, project });
        }
      }

      for (const article of articles) {
        const searchableText = [
          article.title,
          article.abstract,
          article.keywords
        ].map(flatten).join(" ");

        if (explicitlyMentions(searchableText, name)) {
          articleMatches.push({ instrument, article });
        }
      }
    }

    console.log("\nExact scientific name matches:");
    console.log("Instrument ↔ Project:", projectMatches.length);
    console.log("Instrument ↔ Article:", articleMatches.length);

    if (!projectMatches.length && !articleMatches.length) {
      console.log("\nNo exact matches found. No database records changed.");
      return;
    }

    console.log("\nMatched relationships:");
    for (const match of projectMatches) {
      console.log("PROJECT:", match.instrument.name, "↔", match.project.title);
    }
    for (const match of articleMatches) {
      console.log("ARTICLE:", match.instrument.name, "↔", match.article.title);
    }

    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    backupDir = path.join(backupRoot, "before-instrument-linking-" + stamp);
    fs.mkdirSync(backupDir, { recursive: true });

    for (const [name, records] of [
      ["instruments", instruments],
      ["projects", projects],
      ["articles", articles]
    ]) {
      fs.writeFileSync(
        path.join(backupDir, name + ".json"),
        EJSON.stringify(records, null, 2)
      );
    }

    console.log("\nRelationship backup created:", backupDir);

    for (const { instrument, project } of projectMatches) {
      await Instrument.updateOne(
        { _id: instrument._id },
        { $addToSet: {
          relatedProjects: referenceValue(Instrument, "relatedProjects", project._id)
        }}
      );

      await Project.updateOne(
        { _id: project._id },
        { $addToSet: {
          relatedInstruments: referenceValue(Project, "relatedInstruments", instrument._id)
        }}
      );
    }

    for (const { instrument, article } of articleMatches) {
      await Instrument.updateOne(
        { _id: instrument._id },
        { $addToSet: {
          relatedArticles: referenceValue(Instrument, "relatedArticles", article._id)
        }}
      );

      await Article.updateOne(
        { _id: article._id },
        { $addToSet: {
          relatedInstruments: referenceValue(Article, "relatedInstruments", instrument._id)
        }}
      );
    }

    const [finalInstruments, finalProjects, finalArticles] = await Promise.all([
      Instrument.find({ isPublished: true }).lean(),
      Project.find({ isPublished: true }).lean(),
      Article.find({ isPublished: true }).lean()
    ]);

    const instrumentProjectLinks = finalInstruments.reduce(
      (sum, item) => sum + (item.relatedProjects?.length || 0), 0
    );
    const instrumentArticleLinks = finalInstruments.reduce(
      (sum, item) => sum + (item.relatedArticles?.length || 0), 0
    );
    const projectInstrumentLinks = finalProjects.reduce(
      (sum, item) => sum + (item.relatedInstruments?.length || 0), 0
    );
    const articleInstrumentLinks = finalArticles.reduce(
      (sum, item) => sum + (item.relatedInstruments?.length || 0), 0
    );

    console.log("\nVERIFIED RELATIONSHIPS:");
    console.log("Instrument → Projects:", instrumentProjectLinks);
    console.log("Projects → Instruments:", projectInstrumentLinks);
    console.log("Instrument → Articles:", instrumentArticleLinks);
    console.log("Articles → Instruments:", articleInstrumentLinks);
    console.log("\nSUCCESS: Explicit scientific relationships saved.");
    console.log("Recovery backup:", backupDir);

  } catch (error) {
    console.error("\nERROR:", error.message);
    console.error("No automatic rollback was attempted; inspect the recovery backup if an update was interrupted.");
    process.exitCode = 1;
  } finally {
    if (connected) await mongoose.disconnect();
  }
}

main();
