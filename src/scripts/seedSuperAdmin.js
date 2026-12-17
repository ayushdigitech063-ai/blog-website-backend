require("dotenv").config();
const mongoose = require("mongoose");
const { User } = require("../models/User.model");
const { ROLES } = require("../constants/roles");

const seedSuperAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected for seeding...");

    const email = process.env.SUPER_ADMIN_EMAIL;
    const password = process.env.SUPER_ADMIN_PASSWORD;
    const name = process.env.SUPER_ADMIN_NAME || "Super Admin";

    if (!email || !password) {
      throw new Error("SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be set in .env");
    }

    const existingSuperAdmin = await User.findOne({ role: ROLES.SUPER_ADMIN });

    if (existingSuperAdmin) {
      console.log(`Super Admin already exists (${existingSuperAdmin.email}). Setup is locked.`);
      process.exit(0);
    }

    const superAdmin = await User.create({
      name,
      email,
      password,
      role: ROLES.SUPER_ADMIN,
      isActive: true,
    });

    console.log("Super Admin created successfully:");
    console.log({
      id: superAdmin._id,
      name: superAdmin.name,
      email: superAdmin.email,
      role: superAdmin.role,
    });

    process.exit(0);
  } catch (error) {
    console.error("Error seeding Super Admin:", error.message);
    process.exit(1);
  }
};

seedSuperAdmin();