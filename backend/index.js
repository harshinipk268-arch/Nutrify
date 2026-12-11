const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const userModel = require("./Schema/userSchema");
const foodModel = require("./Schema/foodSchema");
const trackModel = require("./Schema/trackSchema");
require("dotenv").config();
const helmet = require("helmet");
const limiter = require("express-rate-limit");
const cors = require("cors");
const path = require("path");

// Creating a server using Express
const app = express();

app.use(express.json());

app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
            fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'", "https://dummyjson.com"]
        }
    }
}));

app.use(cors());

app.use(express.static(path.join(__dirname, "public")));

// Rate Limiting

const rateLimit = limiter.rateLimit({
    windowMs: 5 * 60 * 1000,
    limit: 5,
    message: "Please try after 5 minutes"
});

app.use("/login", rateLimit);
app.use("/register", rateLimit);


// Authentication Middleware

function middleware(req, res, next) {

    let auth = req.headers.authorization;

    if (!auth) {
        return res.status(401).send({
            message: "Authorization token is required"
        });
    }

    let token = auth.split(" ")[1];

    if (!token) {
        return res.status(401).send({
            message: "Token is required"
        });
    }

    jwt.verify(token, process.env.secret_key, (err, success) => {

        if (err) {
            return res.status(401).send({
                message: "Invalid Token"
            });
        }

        req.user = success;
        console.log(success);

        next();
    });
}


// Admin Authentication Middleware

function AuthMiddleware(req, res, next) {

    if (!req.user || req.user.role !== "admin") {
        return res.status(403).send({
            message: "Only Admins are allowed"
        });
    }

    next();
}


// HOME / HEALTH CHECK

app.get("/", (req, res) => {
    res.send("Nutrify Backend is running!");
});


// FOOD ENDPOINT

app.get("/food", async (req, res) => {

    try {

        let data = await foodModel.find();

        res.status(200).send(data);

    }
    catch (err) {

        console.log(err);

        res.status(500).send({
            message: "Server failed"
        });
    }
});


// REGISTER ENDPOINT

app.post("/register", async (req, res) => {

    try {

        const userCred = {
            ...req.body,
            email: String(req.body.email || "").trim().toLowerCase(),
            role: "user",
            password: await bcrypt.hash(req.body.password, 10)
        };

        await userModel.create(userCred);

        res.status(201).send({
            message: "User Created"
        });

    }
    catch (err) {

        res.status(err.code === 11000 ? 409 : 400).send({
            message: err.code === 11000
                ? "An account with this email already exists"
                : err.message
        });
    }
});


// LOGIN ENDPOINT

app.post("/login", async (req, res) => {

    let userCred = req.body;

    try {

        let data = await userModel.findOne({
            email: String(userCred.email || "").trim().toLowerCase()
        });

        if (!data) {
            return res.status(401).send({
                message: "Email or password is incorrect"
            });
        }

        let success = await bcrypt.compare(
            userCred.password,
            data.password
        );

        if (!success) {
            return res.status(401).send({
                message: "Email or password is incorrect"
            });
        }

        jwt.sign(
            {
                id: data._id,
                role: data.role,
                email: data.email,
                name: data.name
            },
            process.env.secret_key,
            {
                expiresIn: "7d"
            },
            (err, token) => {

                if (err) {
                    return res.status(500).send({
                        message: "Token not generated"
                    });
                }

                res.status(200).send({
                    message: "user login success",
                    Token: token
                });
            }
        );

    }
    catch (err) {

        console.log(err);

        res.status(500).send({
            message: "Server failed"
        });
    }
});


// SEARCHING A SPECIFIC FOOD VALUE

app.get("/food/:name", async (req, res) => {

    let userFood = req.params.name;

    try {

        let data = await foodModel.find({
            name: {
                $regex: userFood,
                $options: "i"
            }
        });

        if (data.length === 0) {

            return res.status(404).send({
                message: "Food not found"
            });
        }

        res.status(200).send(data);

    }
    catch (err) {

        console.log(err);

        res.status(500).send({
            message: "Server failed"
        });
    }
});


// ADDING FOOD DATA INTO TRACK

app.post("/addtrack", middleware, async (req, res) => {

    let userData = req.body;

    if (String(userData.userId) !== String(req.user.id)) {

        return res.status(403).send({
            message: "You can only add food to your own diary"
        });
    }

    try {

        let data = await trackModel.create(userData);

        res.status(201).send({
            message: "Data added to track"
        });

    }
    catch (err) {

        console.log(err);

        res.status(500).send({
            message: "Server failed"
        });
    }
});


// ADD NEW DISH BY ADMIN

app.post("/addnewdish", middleware, AuthMiddleware, async (req, res) => {

    let data = req.body;

    try {

        let food = await foodModel.create(data);

        res.status(201).send(food);

    }
    catch (err) {

        res.status(400).send({
            message: err.message
        });
    }
});


// GETTING FOOD DATA FOR A SPECIFIC DATE

app.get("/mytrack/:id/:date", middleware, async (req, res) => {

    let id = req.params.id;

    if (String(id) !== String(req.user.id)) {

        return res.status(403).send({
            message: "You can only view your own diary"
        });
    }

    let date = new Date(req.params.date);

    if (isNaN(date.getTime())) {
        return res.status(400).send({
            message: "Invalid date"
        });
    }

    let stringDate = date.getDate() + "/" +
        (date.getMonth() + 1) + "/" +
        date.getFullYear();

    try {

        let data = await trackModel.find({
            userId: id,
            date: stringDate
        }).populate("foodId");

        res.status(200).send(data);

    }
    catch (err) {

        console.log(err);

        res.status(500).send({
            message: "Server failed"
        });
    }
});


// USERS ENDPOINT - ADMIN ONLY

app.get("/users", middleware, AuthMiddleware, async (req, res) => {

    try {

        let data = await userModel.find();

        res.status(200).send(data);

    }
    catch (err) {

        console.log(err);

        res.status(500).send({
            message: "Server failed"
        });
    }
});


// DATABASE CONNECTION AND SERVER START

const PORT = process.env.PORT || 10000;

async function startServer() {

    try {

        await mongoose.connect(process.env.MONGO_URI);

        console.log("Connected to Atlas Database");

        app.listen(PORT, "0.0.0.0", () => {
            console.log("Server is running on port " + PORT);
        });

    }
    catch (err) {

        console.log("Database connection failed:", err);
        process.exit(1);
    }
}

startServer();