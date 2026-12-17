const express = require("express");
const {
  getNavbarCategories,
  getPublicCategories,
} = require("../controllers/category.controller");

const router = express.Router();

// Public Categories (Hover subcategories ke saath)
router.get("/categories/navbar", getNavbarCategories);
router.get("/categories", getPublicCategories);

// Aage aane wali saari Public APIs yahin add hongi:
// router.post("/blogs/guest-submit", ...);
// router.get("/blogs", ...);
// router.get("/blogs/:slug", ...);
// router.post("/newsletter/subscribe", ...);

module.exports = router;