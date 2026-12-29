import { NextFunction, Request, Response } from "express"
import { Role } from "../types/enum.types"
import AppError from "../utils/appError.utlis";
import { verifyJwtToken } from "../utils/jwt.utlis";
import { hasRequiredRole } from "../utils/role.utlis";
import User from "../models/user.model";

export const authenticate=(roles?:Role[])=>{
    return async (req:Request, res:Response, next:NextFunction)=>{
        try{
            //get access token
            const token= req.cookies["access_token"];
            if(!token)
            {
                throw new AppError("Access token is required", 401);
            }
            //verify token (an expired or tampered token must be a 401, not a 500)
            let decoded_data;
            try{
                decoded_data= verifyJwtToken(token);
            } catch {
                throw new AppError("Invalid access token", 401);
            }
            if(!decoded_data)
            {
                throw new AppError("Invalid access token", 401);
            }
            //SECURITY: never trust the role that is stored inside the token.
            //The token may be days old, so we read the CURRENT role from the database.
            //This is what makes promotions and demotions take effect immediately,
            //even for users who are already logged in.
            const user= await User.findById(decoded_data._id).select("role email");
            if(!user)
            {
                throw new AppError("User no longer exists", 401);
            }
            //role based access (SUPER_ADMIN > ADMIN > CITIZEN)
            if(roles && !hasRequiredRole(user.role, roles)){
                throw new AppError("You are not authorized to access this resource", 403);
            }
            req.user={ 
                _id:user._id,
                role:user.role,
                email:user.email
            };
            next();
        } catch (error) {
            next(error);
            }
        }
    };
