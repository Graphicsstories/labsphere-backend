const fs = require("fs");
const mongoose = require("mongoose");

const base = "C:/LabSphere/dataset/data";
const read = name => JSON.parse(fs.readFileSync(`${base}/${name}`, "utf8").replace(/^\uFEFF/, ""));

const practicals = read("life-sciences-practicals.json");
const instruments = read("life-sciences-instruments.json");
const articles = read("life-sciences-articles.json");
const verified = read("life-sciences-articles-verified.json");

const Project = require("./src/models/Project");
const Instrument = require("./src/models/Instrument");
const Article = require("./src/models/Article");

const norm = value => String(value || "").trim().toLowerCase();
const duplicates = (rows, field) => {
  const seen = new Set();
  const dupes = [];
  for (const row of rows) {
    const key = norm(row[field]);
    if (key && seen.has(key)) dupes.push(row[field]);
    if (key) seen.add(key);
  }
  return dupes;
};

async function main() {
  await mongoose.connect("mongodb://127.0.0.1:27017/labsphere");

  const existingProjects = await Project.find({}, "title datasetId").lean();
  const existingInstruments = await Instrument.find({}, "name").lean();
  const existingArticles = await Article.find({}, "title doi url").lean();

  console.log("\n========== PRACTICAL READINESS ==========");
  const projectTitles = new Set(existingProjects.map(x => norm(x.title)));
  console.log("Dataset practicals:", practicals.length);
  console.log("Duplicate titles within practical dataset:", duplicates(practicals, "title").length);
  console.log("Titles already present in Projects:", practicals.filter(x => projectTitles.has(norm(x.title))).length);
  console.log("Missing titles:", practicals.filter(x => !norm(x.title)).length);
  console.log("Missing dataset IDs:", practicals.filter(x => !(x.datasetId || x.datasetKey)).length);
  console.log("Practical sample procedure step:", JSON.stringify(practicals[0].procedureSteps?.[0] ?? null));

  console.log("\n========== INSTRUMENT READINESS ==========");
  console.log("Dataset instruments:", instruments.length);
  console.log("Existing instruments:", existingInstruments.length);
  console.log("Duplicate names within dataset:", duplicates(instruments, "name").length);
  console.log("Missing names:", instruments.filter(x => !norm(x.name)).length);
  console.log("Names already in database:", instruments.filter(x =>
    existingInstruments.some(y => norm(y.name) === norm(x.name))
  ).length);

  console.log("\n========== ARTICLE READINESS ==========");
  console.log("Simple article dataset:", articles.length);
  console.log("Verified metadata dataset:", verified.length);
  console.log("Duplicate DOIs in simple dataset:", duplicates(articles.filter(x => x.doi), "doi").length);
  console.log("Missing title:", articles.filter(x => !norm(x.title)).length);
  console.log("Missing URL:", articles.filter(x => !/^https?:\/\//i.test(x.url || "")).length);
  console.log("Missing DOI:", articles.filter(x => !norm(x.doi)).length);
  console.log("Existing article records:", existingArticles.length);

  const verifiedDois = new Set(verified.map(x => norm(x.doi)).filter(Boolean));
  console.log("Simple articles matched by DOI in verified dataset:",
    articles.filter(x => x.doi && verifiedDois.has(norm(x.doi))).length);

  console.log("\n========== SAMPLE DATA MAPPING VALIDATION ==========");
  const practical = practicals[0];
  const instrument = instruments[0];
  const article = articles[0];

  const checks = [
    ["Practical as Project", new Project({
      datasetId: practical.datasetId || practical.datasetKey,
      title: practical.title,
      description: practical.description,
      aim: practical.aim,
      principle: practical.principle,
      methodology: practical.methodology,
      procedureSteps: practical.procedureSteps,
      materials: practical.materials,
      reagentDetails: practical.reagentDetails,
      formulas: practical.formulas,
      instruments: practical.instruments,
      instrumentGuides: practical.instrumentGuides,
      advantages: practical.advantages,
      limitations: practical.limitations,
      results: practical.results,
      observations: practical.observations,
      safetyPrecautions: practical.safetyPrecautions,
      category: practical.category,
      difficulty: practical.difficulty,
      tags: practical.tags,
      isPublished: false
    })],
    ["Instrument", new Instrument({ ...instrument, isPublished: false })],
    ["Article", new Article({
      title: article.title,
      abstract: article.abstract,
      authors: article.authors,
      journal: article.journal,
      publicationDate: article.publicationDate,
      doi: article.doi,
      url: article.url,
      source: article.source,
      category: article.category,
      keywords: article.keywords,
      isPublished: false
    })]
  ];

  for (const [label, doc] of checks) {
    const error = doc.validateSync();
    console.log(label + ":", error ? error.message : "VALID");
  }

  await mongoose.disconnect();
}

main().catch(async error => {
  console.error(error);
  await mongoose.disconnect();
  process.exitCode = 1;
});
