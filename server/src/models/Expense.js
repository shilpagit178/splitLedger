import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

const paise = (min) => ({
  type: Number,
  required: true,
  min,
  validate: { validator: Number.isSafeInteger, message: "must be a safe integer (paise)" },
});

const participantSchema = new mongoose.Schema(
  { userId: { type: ObjectId, ref: "User", required: true }, owedPaise: paise(0) },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
  {
    groupId: { type: ObjectId, ref: "Group", required: true },
    payer: { type: ObjectId, ref: "User", required: true },
    description: { type: String, required: true, trim: true, maxlength: 140 },
    totalPaise: paise(1),
    splitType: { type: String, required: true, enum: ["equal", "exact", "percentage", "shares"] },
    participants: {
      type: [participantSchema],
      validate: [
        { validator: (arr) => arr.length > 0, message: "needs at least one participant" },
        {
          validator: function (arr) {
            return arr.reduce((sum, p) => sum + p.owedPaise, 0) === this.totalPaise;
          },
          message: "owed amounts must add up to totalPaise",
        },
      ],
    },
  },
  { timestamps: true }
);

// the main query: this group's expenses, newest first
expenseSchema.index({ groupId: 1, createdAt: -1 });

export default mongoose.model("Expense", expenseSchema);