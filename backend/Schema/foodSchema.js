const mongoose = require("mongoose");

let foodSchema = mongoose.Schema({
name:{
    type:String,
    required:[true,"Name is required"],
    minlength:[3,"Atleast 3 char needed in Name"]
},
category:{
    type:String,
    required:[true,"Category is required"],
    enum:["Fruits","Grains","Indian Dishes"]
},
image:{
    type:String,
    required:[true,"Image is required"]
},
servingSize:{
    type:Number,
    required:[true,"Serving Size is required"],
    default:"100"
},
servingUnit:{
    type:String,
    required:[true,"Serving Unit is required"],
    default:"g"
},
calories:{
    type:Number,
    required:[true,"Calories is required"]
},
protein:{
    type:Number,
    required:[true,"Protein is required"]
},
carbs:{
    type:Number,
    required:[true,"Carbs is required"]
},
fats:{
    type:Number,
    required:[true,"Fats is required"]
},
fiber:{
    type:Number,
    required:[true,"Fiber is required"]
},
sugar:{
    type:Number,
    required:[true,"Sugar is required"]
},
saturatedFat:{
    type:Number,
    required:[true,"Saturated Fat is required"] 
},
cholesterol:{
    type:Number,
    required:[true,"Cholesterol is required"]
},
sodium:{
    type:Number,
    required:[true,"Sodium is required"]
},
potassium:{
    type:Number,
    required:[true,"Potassium is required"]
},
vitaminC:{
    type:Number,
    required:[true,"Vitamin C is required"]}
    ,
    calcium:{
    type:Number,
    required:[true,"Calcium is required"]
    },
    iron:{
    type:Number,
    required:[true,"Iron is required"]
    },
    foodType:{
    type:String,
    required:[true,"Food Type is required"],
    enum:["Vegetarian","Non-Vegetarian"]
    }

},{timestamps:true})

let foodModel = mongoose.model("foods",foodSchema);

module.exports = foodModel;