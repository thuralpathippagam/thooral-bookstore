import { Request, Response } from "express";
import mongoose from "mongoose";
import Book from "../models/Book";
import cloudinary from "../config/cloudinary";
import { createBook, manageBookRemoval, updateBook } from "./bookController";
import { serializeBookImages } from "../utils/bookImages";

const cleanupUploads = async (req: Request) => {
  const files = req.files as Express.Multer.File[] | undefined;
  await Promise.all((files || []).map(async (file) => {
    try {
      await cloudinary.uploader.destroy(file.filename);
    } catch (error) {
      console.error("Failed to clean up Diary & Calendar cover image:", error);
    }
  }));
};

export const getAdminDiaryCalendarBooks = async (_req: Request, res: Response): Promise<void> => {
  try {
    const books = await Book.find({ isDiaryCalendar: true }).populate("category", "name slug").sort({ createdAt: -1 });
    res.json({ success: true, books: books.map(serializeBookImages) });
  } catch (error) {
    console.error("Get admin Diary & Calendar products error:", error);
    res.status(500).json({ success: false, message: "Unable to load Diary & Calendar products" });
  }
};

export const createDiaryCalendarBook = async (req: Request, res: Response): Promise<void> => {
  req.body.isDiaryCalendar = true;
  req.body.isUpcoming = false;
  await createBook(req, res);
};

export const updateDiaryCalendarBook = async (req: Request, res: Response): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const book = id && mongoose.Types.ObjectId.isValid(id) ? await Book.findOne({ _id: id, isDiaryCalendar: true }) : null;
  if (!book) {
    await cleanupUploads(req);
    res.status(404).json({ success: false, message: "Diary & Calendar product not found" });
    return;
  }
  req.body.isDiaryCalendar = true;
  req.body.isUpcoming = false;
  await updateBook(req, res);
};

export const deleteDiaryCalendarBook = async (req: Request, res: Response): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const book = id && mongoose.Types.ObjectId.isValid(id) ? await Book.findOne({ _id: id, isDiaryCalendar: true }) : null;
  if (!book) {
    res.status(404).json({ success: false, message: "Diary & Calendar product not found" });
    return;
  }
  await manageBookRemoval(req, res);
};
