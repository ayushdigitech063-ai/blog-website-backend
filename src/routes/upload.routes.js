const express = require("express");
const { uploadImage } = require("../middlewares/upload.middleware");
const { uploadEditorImage } = require("../controllers/upload.controller");

const router = express.Router();

// Rich-text editor image upload (Guest, Author, SEO Manager, Admin, Super Admin)
router.post("/editor-image", uploadImage.single("image"), uploadEditorImage);

module.exports = router;