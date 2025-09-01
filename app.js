const express = require('express');
const app = express();
const userModel = require("./models/user");
const postModel = require("./models/post");
const path = require("path");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");

app.set("view engine", "ejs");

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// 🏠 Home page
app.get("/", (req, res) => {
  res.render("index");
});

app.get("/login", (req, res) => {
  res.render("login");
});

app.get("/logout", (req, res) => {
  res.cookie("token", "");
  res.redirect("/login");
});

// 👤 Profile page (GET only)
app.get("/profile", isLoggedIn, async (req, res) => {
  let user = await userModel.findOne({ email: req.user.email }).populate("posts");
  res.render("profile", { user }); // pass user + posts to ejs
});

// 📝 Create post
app.post("/post", isLoggedIn, async (req, res) => {
  const { content } = req.body;

  let post = await postModel.create({
    content,
    user: req.user.userid,
  });

  let user = await userModel.findById(req.user.userid);
  user.posts.push(post._id);
  await user.save();

  res.redirect("/profile");
});

// 🔑 Login route
app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  let user = await userModel.findOne({ email });
  if (!user) return res.status(400).send("User not found");

  bcrypt.compare(password, user.password, function (err, result) {
    if (err) return res.status(500).send("Error checking password");

    if (result) {
      let token = jwt.sign({ email: email, userid: user._id }, "temp");
      res.cookie("token", token);
      return res.status(200).redirect("/profile");
    } else {
      return res.redirect("/login");
    }
  });
});

// 📝 Register route
app.post("/register", async function (req, res) {
  let { email, name, username, age, password } = req.body;

  let user = await userModel.findOne({ email });
  if (user) return res.status(400).send("User already exists");

  bcrypt.genSalt(10, function (err, salt) {
    bcrypt.hash(password, salt, async function (err, hash) {
      let newUser = await userModel.create({
        username,
        email,
        name,
        age,
        password: hash,
      });

      let token = jwt.sign({ email: email, userid: newUser._id }, "temp");
      res.cookie("token", token);
      res.send("Registration successful ✅");
    });
  });
});

// 🔒 Middleware
function isLoggedIn(req, res, next) {
  if (!req.cookies.token) return res.redirect("/login");

  try {
    let data = jwt.verify(req.cookies.token, "temp");
    req.user = data;
    next();
  } catch (err) {
    return res.redirect("/login");
  }
}

app.listen(3000, () => {
  console.log("✅ Server is running on http://localhost:3000");
});
