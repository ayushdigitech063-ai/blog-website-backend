require("dotenv").config();
const { validateEnv } = require("./src/config/env");
const app = require("./src/app");
const { connectDB } = require("./src/config/db");

validateEnv();

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV || "development"} mode on port ${PORT}`);
  });
});