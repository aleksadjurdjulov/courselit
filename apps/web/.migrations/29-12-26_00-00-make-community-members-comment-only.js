/**
 * Makes communities comment-only: new members get the "comment" role by
 * default, and existing members with the "post" role are moved to "comment".
 * Moderators are never touched.
 *
 * Usage:
 * List communities (read-only):
 *   DB_CONNECTION_STRING=<mongodb-connection-string> node 29-12-26_00-00-make-community-members-comment-only.js
 * Preview the change for some communities (read-only):
 *   DB_CONNECTION_STRING=... node <this file> <communityId> [<communityId>...]
 * Apply it, optionally leaving some members as they are:
 *   DB_CONNECTION_STRING=... KEEP_EMAILS=a@x.com,b@x.com node <this file> <communityId>... --apply
 */
import mongoose from "mongoose";

const DB_CONNECTION_STRING = process.env.DB_CONNECTION_STRING;

if (!DB_CONNECTION_STRING) {
    throw new Error("DB_CONNECTION_STRING is not set");
}

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const communityIds = args.filter((arg) => arg !== "--apply");
const keepEmails = (process.env.KEEP_EMAILS || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

(async () => {
    try {
        await mongoose.connect(DB_CONNECTION_STRING);
        const db = mongoose.connection.db;
        if (!db) {
            throw new Error("Could not connect to database");
        }

        const communities = await db
            .collection("communities")
            .find({
                deleted: { $ne: true },
                ...(communityIds.length
                    ? { communityId: { $in: communityIds } }
                    : {}),
            })
            .toArray();

        if (!communityIds.length) {
            for (const community of communities) {
                console.log(
                    `${community.communityId}  ${community.name}  (default role: ${community.defaultMemberRole || "post"})`,
                );
            }
            return;
        }

        const missing = communityIds.filter(
            (id) => !communities.some((c) => c.communityId === id),
        );
        if (missing.length) {
            throw new Error(`Communities not found: ${missing.join(", ")}`);
        }

        for (const community of communities) {
            const { domain, communityId, name } = community;

            const keepUsers = await db
                .collection("users")
                .find({ domain, email: { $in: keepEmails } })
                .toArray();
            const filter = {
                domain,
                entityId: communityId,
                entityType: "community",
                role: "post",
                userId: { $nin: keepUsers.map((user) => user.userId) },
            };

            const members = await db
                .collection("memberships")
                .find(filter)
                .toArray();
            const authorIds = await db
                .collection("communityposts")
                .distinct("userId", {
                    domain,
                    communityId,
                    userId: { $in: members.map((m) => m.userId) },
                });
            const authors = await db
                .collection("users")
                .find({ domain, userId: { $in: authorIds } })
                .toArray();

            console.log(
                `${name}: ${members.length} member(s) from "post" to "comment"`,
            );
            for (const author of authors) {
                console.log(`   has posted here before: ${author.email}`);
            }

            if (apply) {
                await db
                    .collection("communities")
                    .updateOne(
                        { domain, communityId },
                        { $set: { defaultMemberRole: "comment" } },
                    );
                const result = await db
                    .collection("memberships")
                    .updateMany(filter, { $set: { role: "comment" } });
                console.log(`   ✅ Updated ${result.modifiedCount} member(s)`);
            }
        }

        if (!apply) {
            console.log("Preview only. Add --apply to make the change.");
        }
    } finally {
        await mongoose.connection.close();
    }
})();
