import mongoose, { Document, Schema } from "mongoose";

export interface IBook extends Document {
  title: string;
  slug: string;

  author: string;
  searchAliases: string[];
  bookKind: "single" | "collection";
  publisher?: string;
  isbn?: string;

  description: string;

  category: mongoose.Types.ObjectId;

  images: { url: string; publicId?: string }[];
  coverImage?: string | { url?: string; secure_url?: string; publicId?: string; public_id?: string };

  bookType: "physical" | "ebook" | "both";

  price: number;
  salePrice?: number;
  pdfPrice?: number;
  pdfSalePrice?: number;

  stock: number;

  language: string;
  pages?: number;

  isActive: boolean;
  isFeatured: boolean;
  isNewLaunch: boolean;
  isUpcoming: boolean;
  isDiaryCalendar: boolean;
  publicationDate?: string;

  createdAt: Date;
  updatedAt: Date;
}

const bookSchema = new Schema<IBook>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    author: {
      type: String,
      required: true,
      trim: true,
    },

    searchAliases: { type: [String], default: [] },
    bookKind: { type: String, enum: ["single", "collection"], default: "single" },
    publisher: {
      type: String,
      trim: true,
    },

    isbn: {
      type: String,
      trim: true,
      uppercase: true,
      unique: true,
      sparse: true,
    },

    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },

    category: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },

    images: [
      {
        url: {
          type: String,
          required: true,
        },
        publicId: {
          type: String,
        },
      },
    ],
    coverImage: { type: Schema.Types.Mixed },
    bookType: {
      type: String,
      enum: ["physical", "ebook", "both"],
      default: "physical",
    },

    price: {
      type: Number,
      required: true,
      min: 0,
    },

    salePrice: {
      type: Number,
      min: 0,
    },

    pdfPrice: { type: Number, min: 0 },
    pdfSalePrice: { type: Number, min: 0 },
    stock: {
      type: Number,
      default: 0,
      min: 0,
    },

    language: {
      type: String,
      required: true,
      trim: true,
    },

    pages: {
      type: Number,
      min: 1,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    isFeatured: {
      type: Boolean,
      default: false,
    },
    isNewLaunch: { type: Boolean, default: false },
    isUpcoming: { type: Boolean, default: false },
    isDiaryCalendar: { type: Boolean, default: false },
    publicationDate: { type: String },
  },
  {
    timestamps: true,
  }
);

bookSchema.index({ isActive: 1, isDiaryCalendar: 1, isUpcoming: 1, createdAt: -1 });
bookSchema.index({ category: 1, isActive: 1, createdAt: -1 });
bookSchema.index({ isActive: 1, isFeatured: 1, createdAt: -1 });
bookSchema.index({ isActive: 1, isNewLaunch: 1, createdAt: -1 });
bookSchema.index({ stock: 1, createdAt: -1 });

const Book = mongoose.model<IBook>("Book", bookSchema);

export default Book;
