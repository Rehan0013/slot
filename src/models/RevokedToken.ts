import mongoose, { Document, Model } from "mongoose";

export interface IRevokedToken extends Document {
  jti: string;
  expiresAt: Date;
}

const RevokedTokenSchema = new mongoose.Schema<IRevokedToken>(
  {
    jti: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

RevokedTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const RevokedToken: Model<IRevokedToken> =
  mongoose.models.RevokedToken ||
  mongoose.model<IRevokedToken>("RevokedToken", RevokedTokenSchema);

export default RevokedToken;
