require("dotenv").config();

const mongoose = require("mongoose");
const Project = require("./src/models/Project");

const uri =
    process.env.MONGODB_URI ||
    process.env.MONGO_URI ||
    process.env.DATABASE_URL;

async function inspect() {
    try {
        await mongoose.connect(uri);

        console.log("Database:", mongoose.connection.name);

        const total = await Project.countDocuments();
        console.log("Total project records:", total);

        const related = await Project.find({
            $or: [
                { title: /phylogenetic/i },
                { title: /molecular evolution/i },
                { slug: /phylogenetic/i },
                { description: /phylogenetic/i }
            ]
        }).select("_id title slug images").lean();

        console.log("\nRELATED PROJECTS:", related.length);

        for (const p of related) {
            console.log({
                id: String(p._id),
                title: p.title,
                slug: p.slug,
                imageCount: (p.images || []).length
            });
        }

        console.log("\nRead-only inspection. No records modified.");
    } catch (error) {
        console.log("STOPPED:", error.message);
    } finally {
        await mongoose.disconnect();
    }
}

inspect();
