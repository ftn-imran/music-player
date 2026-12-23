import User from "../models/User.model.js";
import Genre from "../models/Genre.model.js";
import Song from "../models/Song.model.js";

const DEFAULT_GENRES = [
  "Bollywood",
  "Lo-Fi",
  "Workout",
  "Chill",
  "Pop",
  "Hip-Hop",
  "Classical",
  "Indie",
];

export const seedSuperAdmin = async () => {
  const superName = (
    process.env.SUPER_ADMIN_NAME ||
    process.env.SUPERADMIN_NAME ||
    "Super Admin"
  ).trim();
  const superEmail = (
    process.env.SUPER_ADMIN_EMAIL ||
    process.env.SUPERADMIN_EMAIL ||
    ""
  )
    .toLowerCase()
    .trim();
  const superPassword =
    process.env.SUPER_ADMIN_PASSWORD || process.env.SUPERADMIN_PASSWORD || "";

  if (!superEmail || !superPassword) {
    console.warn(
      "Super Admin seeding skipped: SUPER_ADMIN_EMAIL/PASSWORD missing.",
    );
    return;
  }

  // 1. Guarantee strictly ONE superadmin exists: demote any stray superadmin accounts
  await User.updateMany(
    { role: "superadmin", email: { $ne: superEmail } },
    { $set: { role: "admin" } },
  );

  // 2. Find or create the single designated Super Admin account
  let superAdmin = await User.findOne({ email: superEmail });

  if (!superAdmin) {
    superAdmin = await User.create({
      name: superName,
      email: superEmail,
      password: superPassword,
      role: "superadmin",
      isEmailVerified: true,
      isActive: true,
    });
    console.log(`Default Super Admin created from .env (${superEmail})`);
  } else {
    let needsSave = false;

    if (superAdmin.role !== "superadmin") {
      superAdmin.role = "superadmin";
      needsSave = true;
    }
    if (!superAdmin.isEmailVerified) {
      superAdmin.isEmailVerified = true;
      needsSave = true;
    }
    if (!superAdmin.isActive) {
      superAdmin.isActive = true;
      needsSave = true;
    }

    // Sync password if .env SUPER_ADMIN_PASSWORD changed so login never fails
    const passwordMatches = await superAdmin.comparePassword(superPassword);
    if (!passwordMatches) {
      superAdmin.password = superPassword;
      needsSave = true;
    }

    if (needsSave) {
      await superAdmin.save();
      console.log(`Default Super Admin synced with .env (${superEmail})`);
    }
  }

  // 3. Seed default genres if collection is empty
  const genreCount = await Genre.countDocuments();
  if (genreCount === 0) {
    await Genre.insertMany(
      DEFAULT_GENRES.map((name) => ({
        name,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      })),
    );
    console.log("Default genres seeded.");
  }

  // 4. Backfill titleLower on legacy Song docs to prevent unique index collisions
  const legacySongs = await Song.find({
    $or: [
      { titleLower: { $exists: false } },
      { titleLower: null },
      { titleLower: "" },
    ],
  });

  for (const song of legacySongs) {
    if (song.title) {
      try {
        song.titleLower = song.title.trim().toLowerCase();
        await song.save({ validateBeforeSave: false });
      } catch (err) {
        console.warn(
          `Skipped titleLower backfill for song ${song._id} ("${song.title}"):`,
          err.message
        );
      }
    }
  }

  // 5. One-time cleanup: unset unschema'd legacy plaintext refreshToken field from existing user docs
  const legacyTokenCleanup = await User.collection.updateMany(
    { refreshToken: { $exists: true } },
    { $unset: { refreshToken: "" } }
  );
  if (legacyTokenCleanup.modifiedCount > 0) {
    console.log(
      `Cleaned legacy plaintext refreshToken field from ${legacyTokenCleanup.modifiedCount} user document(s).`
    );
  }
};
