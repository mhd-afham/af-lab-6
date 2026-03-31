const express = require("express");
const router = express.Router();
const path = require("path");
const multer = require("multer");
const { posts } = require("../data/store");
const { authenticateToken } = require("../middleware/auth");

// ----- Multer setup for image uploads -----
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, "../public/uploads"));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|gif|webp/;
  const extname = allowedTypes.test(
    path.extname(file.originalname).toLowerCase(),
  );
  const mimetype = allowedTypes.test(file.mimetype);
  if (extname && mimetype) {
    cb(null, true);
  } else {
    cb(new Error("Only image files are allowed."));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

// ----- Helper -----
let nextId = 1;

// ----- Routes -----

// GET /api/posts  — public, with pagination
router.get("/", (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 5;
  const startIndex = (page - 1) * limit;
  const endIndex = startIndex + limit;

  const paginatedPosts = posts.slice(startIndex, endIndex);
  const total = posts.length;

  res.json({
    total,
    page,
    totalPages: Math.ceil(total / limit),
    posts: paginatedPosts,
  });
});

// GET /api/posts/:id  — public
router.get("/:id", (req, res) => {
  const post = posts.find((p) => p.id === parseInt(req.params.id));
  if (!post) {
    return res.status(404).json({ message: "Post not found." });
  }
  res.json(post);
});

// POST /api/posts  — protected, supports optional image upload
router.post("/", authenticateToken, upload.single("image"), (req, res) => {
  const { title, content } = req.body;

  if (!title || !content) {
    return res.status(400).json({ message: "Title and content are required." });
  }

  const newPost = {
    id: nextId++,
    title,
    content,
    author: req.user.username,
    authorId: req.user.id,
    image: req.file ? `/uploads/${req.file.filename}` : null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  posts.push(newPost);
  res
    .status(201)
    .json({ message: "Post created successfully.", post: newPost });
});

// PUT /api/posts/:id  — protected, only author can update
router.put("/:id", authenticateToken, upload.single("image"), (req, res) => {
  const postIndex = posts.findIndex((p) => p.id === parseInt(req.params.id));
  if (postIndex === -1) {
    return res.status(404).json({ message: "Post not found." });
  }

  const post = posts[postIndex];
  if (post.authorId !== req.user.id) {
    return res
      .status(403)
      .json({ message: "You are not authorized to update this post." });
  }

  const { title, content } = req.body;
  posts[postIndex] = {
    ...post,
    title: title || post.title,
    content: content || post.content,
    image: req.file ? `/uploads/${req.file.filename}` : post.image,
    updatedAt: new Date().toISOString(),
  };

  res.json({ message: "Post updated successfully.", post: posts[postIndex] });
});

// DELETE /api/posts/:id  — protected, only author can delete
router.delete("/:id", authenticateToken, (req, res) => {
  const postIndex = posts.findIndex((p) => p.id === parseInt(req.params.id));
  if (postIndex === -1) {
    return res.status(404).json({ message: "Post not found." });
  }

  const post = posts[postIndex];
  if (post.authorId !== req.user.id) {
    return res
      .status(403)
      .json({ message: "You are not authorized to delete this post." });
  }

  posts.splice(postIndex, 1);
  res.json({ message: "Post deleted successfully." });
});

module.exports = router;
