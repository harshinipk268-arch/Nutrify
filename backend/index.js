const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const userModel = require('./Schema/userSchema');
const foodModel = require("./Schema/foodSchema");
const trackModel = require("./Schema/trackSchema");
require("dotenv").config();
const helmet = require("helmet");
const limiter = require("express-rate-limit");
const cors = require("cors")
const path = require("path");
//creating a server using express
const app = express();
app.use(express.json())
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

    

const rateLimit = limiter.rateLimit({
    windowMs: 5 * 60 * 1000, // 5 minutes
    limit:5,
    message:"Please try after 5 minutes" 
});
app.use("/login",rateLimit)
app.use("/register",rateLimit)


//Middleware
function middleware(req,res,next){
let auth = req.headers.authorization;
if(!auth){
res.status(401).send({"message":"Authorization token is required"})
}
else{
    let token = auth.split(" ")[1];
    if(!token){
        res.status(401).send({"message":"Token is required"})
    }
    else{
        jwt.verify(token,process.env.secret_key,(err,success)=>{
            if(success){
                req.user = success;
                console.log(success)
                next();
            }
            else{
                res.status(401).send({"message":"Invalid Token"})
            }
        })
    }
}
}

// Auth middleware
function AuthMiddleware(req,res,next){
    if(req.user.role != "admin"){
        res.status(401).send("Only Admins are allowed")
    }
    else{
        next();
    }
}

//FOOD ENDPOINT

app.get("/food",async(req,res)=>{
   try{
    let data = await foodModel.find();
    res.send(data)
   }
   catch(err){
    console.log(err)
   }
})


//Register Endpoint

app.post('/register',async(req,res)=>{
  try{
    const userCred = { ...req.body, email: String(req.body.email || "").trim().toLowerCase(), role: "user", password: await bcrypt.hash(req.body.password, 10) };
    await userModel.create(userCred);
    res.status(201).send({"message" : "User Created"});
  } catch(err) {
    res.status(err.code === 11000 ? 409 : 400).send({ message: err.code === 11000 ? "An account with this email already exists" : err.message });
  }
})

//lOGIN ENDPOINT
app.post("/login",async(req,res)=>{
   let userCred = req.body;
   try{
   let data =  await userModel.findOne({email:String(userCred.email || "").trim().toLowerCase()})
   if(!data){
    res.status(401).send({"message":"Email or password is incorrect"})
   }
   else{
    bcrypt.compare(userCred.password,data.password,(err,success)=>{
        if(success){
            jwt.sign({id:data._id,role:data.role,email:data.email,name:data.name},process.env.secret_key,{ expiresIn: "7d" },(err,token)=>{
                if(token){
                    res.send({"message":"user login success",
                    "Token":token})
                }
                else{
                    res.send({"message":"Token not generated"})
                }
            })
        }
        else{
            res.status(401).send({"message":"Email or password is incorrect"})
        }
    })
   }
   }
   catch(err){
    console.log(err)
   }
})

//Searching a specific food value

app.get("/food/:name",async (req,res)=>{
 let userFood = req.params.name
 try{
      let data = await foodModel.find({name:{$regex:userFood,$options:'i'}})
      if(!data){
        res.status(404).send({"message":"Food not found"})
      }
     else{
      res.status(200).send(data)}
 }
 catch(err){
res.status(500).send({"message":"Server failed "})
console.log(err)}
})

//adding food data into track
app.post("/addtrack",middleware,async(req,res)=>{
       let userData=req.body;
       if(String(userData.userId) !== String(req.user.id)){
        return res.status(403).send({message:"You can only add food to your own diary"});
       }
       try{
        let data =await trackModel.create(userData)
        res.status(201).send({"message":"Data added to track"})                 
       }
       catch(err){
        res.status(500).send({"message":"Server failed"})
        console.log(err)
       }
})

//addnewdish by admin
app.post("/addnewdish",middleware, AuthMiddleware, async (req, res) => {
 let data = req.body
    try {
    food = await foodModel.create(data);
    res.status(201).send(food);
  } catch (err) {
    res.status(400).send({ message: err.message });
  }
});
//tracking the food data for a specific user
// app.get("/mytrack/:userId/:date",async(req,res)=>{
// let userId = req.params.userId;
// let date = req.params.date.replaceAll("-", "/");
// try{
//     let data = await trackModel.findOne({userId:userId,date:date})
//     res.status(200).send(data)
// }
// catch(err){
//     res.status(500).send({"message":"Server failed"})
//     console.log(err)
// }

// })


//getting the food data for a specific date
app.get("/mytrack/:id/:date",middleware,async(req,res)=>{
   let id = req.params.id;
    if(String(id) !== String(req.user.id)){
        return res.status(403).send({message:"You can only view your own diary"});
    }
    let date = new Date(req.params.date);
    let stringDate = date.getDate()+"/"+(date.getMonth()+1)+"/"+date.getFullYear();
    
    try{
        let data = await trackModel.find({userId:id,date:stringDate}).populate("foodId")
        res.status(200).send(data)
    }
    catch(err){
        res.status(500).send({"message":"Server failed"})
        console.log(err)
    }
})
// Users endpoint
app.get("/users",AuthMiddleware,async (req,res)=>{
   try{
    let data = await userModel.find();
    res.status(200).send(data)
   }
   catch(err){
    res.status(500).send({"message":"Server failed"})
    console.log(err)
   }
})


//Connecting to database
mongoose.connect(process.env.MONGO_URI)
.then(()=>{
    console.log("Connected to Atlas Database")
})
.catch((err)=>{console.log(err)})

//Port connection
app.listen(process.env.port,() => {
  console.log("Server is running on port " + process.env.port);
})
