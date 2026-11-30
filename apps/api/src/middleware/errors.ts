import type {ErrorRequestHandler,RequestHandler} from "express";
import mongoose from "mongoose";
export class AppError extends Error {
 constructor(public readonly statusCode:number,message:string){super(message);this.name="AppError";}
}
export const notFoundHandler:RequestHandler=(_req,res)=>{res.status(404).json({error:{code:"NOT_FOUND",message:"Resource not found"}});};
export const errorHandler:ErrorRequestHandler=(error:unknown,_req,res,_next)=>{
 if(error instanceof AppError){res.status(error.statusCode).json({error:{code:"APPLICATION_ERROR",message:error.message}});return;}
 if(error instanceof mongoose.Error.ValidationError||error instanceof mongoose.Error.CastError){res.status(400).json({error:{code:"VALIDATION_ERROR",message:"Request contains invalid data"}});return;}
 if(error&&typeof error==="object"&&"code" in error&&error.code===11000){res.status(409).json({error:{code:"CONFLICT",message:"A record with these details already exists"}});return;}
 console.error("Unhandled request error",error);
 res.status(500).json({error:{code:"INTERNAL_ERROR",message:"An unexpected error occurred"}});
};
