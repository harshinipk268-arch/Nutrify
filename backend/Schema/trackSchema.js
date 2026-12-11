const mongoose = require("mongoose")
let trackSchema = mongoose.Schema({
    userId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"users",
        required:[true,"UserId is required"]
    },
    foodId:
    {
        type:mongoose.Schema.Types.ObjectId,
        ref:"foods",
        required:[true,"FoodId is required"]
    },
    date:
    {
        type:String,
        default:new Date().toLocaleDateString()
    },
    quantity:
    {
        type:Number,
        required:[true,"Quantity is mandatory"]
    }
},{timestamps:true})

let trackModel = mongoose.model("tracks",trackSchema)
module.exports = trackModel;