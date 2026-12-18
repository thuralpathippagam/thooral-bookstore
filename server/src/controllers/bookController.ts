import { normalizeSearch, parseSearchAliases, escapeSearch, searchFields, searchRank } from "../utils/bookSearch";
import { Request, Response } from "express";
import mongoose from "mongoose";
import Book from "../models/Book";
import Cart from "../models/Cart";
import Review from "../models/Review";
import { validatePdfPricing } from "../utils/bookPricing";
import { cleanupUploadedBookImages, deleteBookImagesFromCloudinary, getBookImages, resolveBookImages, serializeBookImages } from "../utils/bookImages";
import { notifyUpcomingBookSubscribers } from "./bookNotifyController";

const asBoolean = (value: unknown, fallback = false) => value === undefined ? fallback : value === true || value === "true";

// CREATE BOOK
export const createBook = async (
  req: Request,
  res: Response
): Promise<void> => {
  const files = req.files as Express.Multer.File[] | undefined;
  let persisted = false;
  try {
    const {
      title,
      slug,
      author,
      publisher,
      isbn,
      description,
      category,
      bookType,
      price,
      salePrice,
      pdfPrice,
      pdfSalePrice,
      stock,
      language,
      pages,
      isFeatured,
      isNewLaunch,
      isUpcoming,
      isDiaryCalendar,
      publicationDate,
      isActive,
    } = req.body;

    if (
      !title ||
      !slug ||
      !author ||
      !description ||
      !category ||
      price === undefined ||
      !language
    ) {
      await cleanupUploadedBookImages(files);
      res.status(400).json({
        success: false,
        message:
          "Title, slug, author, description, category, price and language are required",
      });
      return;
    }

    if (!mongoose.Types.ObjectId.isValid(category)) {
      await cleanupUploadedBookImages(files);
      res.status(400).json({
        success: false,
        message: "Invalid category ID",
      });
      return;
    }

    if (publicationDate && (typeof publicationDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(publicationDate) || !Number.isFinite(Date.parse(publicationDate)) || new Date(publicationDate).toISOString().slice(0, 10) !== publicationDate)) { await cleanupUploadedBookImages(files); res.status(400).json({ success: false, message: "Enter a valid publication date" }); return; }
    const regularPrice = Number(price);
    const discountedPrice = salePrice === "" || salePrice === undefined ? undefined : Number(salePrice);
    if (!Number.isFinite(regularPrice) || regularPrice < 0 || (discountedPrice !== undefined && (!Number.isFinite(discountedPrice) || discountedPrice <= 0 || discountedPrice >= regularPrice))) {
      await cleanupUploadedBookImages(files);
      res.status(400).json({ success: false, message: "Enter a valid price; sale price must be lower than the regular price" });
      return;
    }

    const pdfPricing = { pdfPrice: pdfPrice === "" || pdfPrice == null ? undefined : Number(pdfPrice), pdfSalePrice: pdfSalePrice === "" || pdfSalePrice == null ? undefined : Number(pdfSalePrice) };
    try { validatePdfPricing({ bookType: bookType || "physical", price: regularPrice, salePrice: discountedPrice, ...pdfPricing }); } catch (error) { await cleanupUploadedBookImages(files); res.status(400).json({ success: false, message: (error as Error).message }); return; }
    const existingBook = await Book.findOne({
      slug: slug.toLowerCase().trim(),
    });

    if (existingBook) {
      await cleanupUploadedBookImages(files);
      res.status(409).json({
        success: false,
        message: "Book with this slug already exists",
      });
      return;
    }

    if (req.body.bookKind !== undefined && !["single", "collection"].includes(req.body.bookKind)) {
      await cleanupUploadedBookImages(files); res.status(400).json({ success: false, message: "Invalid book classification" }); return;
    }
    let searchAliases: string[];
    try { searchAliases = parseSearchAliases(req.body.searchAliases ?? []); } catch (error) { await cleanupUploadedBookImages(files); res.status(400).json({ success: false, message: (error as Error).message }); return; }
    let bookImages: ReturnType<typeof resolveBookImages>;
    try {
      bookImages = resolveBookImages([], files || [], req.body.imageOrder);
    } catch (error) {
      await cleanupUploadedBookImages(files);
      res.status(400).json({ success: false, message: (error as Error).message });
      return;
    }
    const book = await Book.create({
      searchAliases,
      bookKind: req.body.bookKind ?? "single",
      title: title.trim(),
      slug: slug.toLowerCase().trim(),
      author: author.trim(),
      publisher: typeof publisher === "string" && publisher.trim() ? publisher.trim() : undefined,
      isbn: typeof isbn === "string" && isbn.trim() ? isbn.trim().toUpperCase() : undefined,
      description: description.trim(),
      category,
      images: bookImages,
      bookType: bookType || "physical",
      ...pdfPricing,
      price: Number(price),
      salePrice: salePrice === "" || salePrice === undefined ? undefined : Number(salePrice),
      stock: stock || 0,
      language: language.trim(),
      pages,
      isFeatured: asBoolean(isFeatured),
      isNewLaunch: asBoolean(isNewLaunch),
      isUpcoming: asBoolean(isUpcoming),
      isDiaryCalendar: asBoolean(isDiaryCalendar),
      publicationDate: publicationDate || undefined,
      isActive: asBoolean(isActive, true),
    });
    persisted = true;

    const populatedBook = await book.populate("category");

    res.status(201).json({
      success: true,
      message: "Book created successfully",
      book: serializeBookImages(populatedBook),
    });
  } catch (error: any) {
    if (!persisted) await cleanupUploadedBookImages(files);
    console.error("Create Book Error:", error);

    if (error instanceof mongoose.Error.ValidationError) {
      const errors = Object.values(error.errors).map((e: any) => e.message);
      res.status(400).json({
        success: false,
        message: "Validation failed",
        errors,
      });
      return;
    }

    const message = error?.message || "Create book failed";

    res.status(500).json({
      success: false,
      message,
    });
    return;
  }
};


// GET ALL BOOKS
export const getBooks = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const {
      search,
      category,
      language,
      bookType,
      featured,
      newLaunch,
      upcoming,
      diaryCalendar,
      minPrice,
      maxPrice,
      page = "1",
      limit = "12",
    } = req.query;

    const pageNumber = Math.max(Number(page), 1);
    const limitNumber = Math.min(
      Math.max(Number(limit), 1),
      50
    );

    const skip = (pageNumber - 1) * limitNumber;

    const filter: any = {
      isActive: true,
    };

    if (search !== undefined && (typeof search !== "string" || search.length > 200)) {
      res.status(400).json({ success: false, message: "Search must be text of at most 200 characters" }); return;
    }
    const query = typeof search === "string" ? normalizeSearch(search) : "";
    if (query) filter.$or = searchFields.map(field => ({ [field]: { $regex: escapeSearch(query), $options: "i" } }));

    // Category
    if (category) {
      if (!mongoose.Types.ObjectId.isValid(category as string)) {
        res.status(400).json({
          success: false,
          message: "Invalid category ID",
        });
        return;
      }

      filter.category = new mongoose.Types.ObjectId(category as string);
    }

    // Language
    if (language) {
      filter.language = language;
    }

    // Book type
    if (bookType) {
      filter.bookType =
        bookType === "physical"
          ? { $in: ["physical", "both"] }
          : bookType === "ebook"
            ? { $in: ["ebook", "both"] }
            : bookType;
    }

    // Featured
    if (featured === "true") {
      filter.isFeatured = true;
    }
    if (newLaunch === "true") filter.isNewLaunch = true;
    filter.isDiaryCalendar = diaryCalendar === "true" ? true : { $ne: true };
    filter.isUpcoming = upcoming === "true" ? true : { $ne: true };
    if (req.query.bookKind !== undefined) {
      if (req.query.bookKind !== "single" && req.query.bookKind !== "collection") {
        res.status(400).json({ success: false, message: "Invalid book classification" }); return;
      }
      // Missing classification on legacy documents means an individual book.
      filter.bookKind = req.query.bookKind === "single" ? { $in: ["single", null] } : "collection";
    }

    // Price range
    if (minPrice || maxPrice) {
      filter.price = {};

      if (minPrice) {
        filter.price.$gte = Number(minPrice);
      }

      if (maxPrice) {
        filter.price.$lte = Number(maxPrice);
      }
    }

    const rankedIds = query ? await Book.aggregate<{ _id: mongoose.Types.ObjectId }>([
      { $match: filter }, { $addFields: { searchRank: searchRank(query) } },
      { $sort: { searchRank: 1, createdAt: -1, _id: 1 } },
      { $skip: skip }, { $limit: limitNumber }, { $project: { _id: 1 } },
    ]) : null;
    const sortOption = typeof req.query.sort === "string" ? req.query.sort : "";
    const sortSpec: Record<string, 1 | -1> =
      sortOption === "price_asc"
        ? { price: 1, createdAt: -1 }
        : sortOption === "price_desc"
          ? { price: -1, createdAt: -1 }
          : sortOption === "title_asc"
            ? { title: 1, createdAt: -1 }
            : { createdAt: -1 };

    const [books, total] = await Promise.all([
      Book.find(rankedIds ? { _id: { $in: rankedIds.map(item => item._id) } } : filter)
        .populate("category", "name slug")
        .sort(sortSpec)
        .skip(rankedIds ? 0 : skip)
        .limit(limitNumber),

      Book.countDocuments(filter),
    ]);

    if (rankedIds) {
      const order = new Map(rankedIds.map((item, index) => [String(item._id), index]));
      books.sort((a, b) => order.get(String(a._id))! - order.get(String(b._id))!);
    }
    const reviewStats = await Review.aggregate([
      { $match: { book: { $in: books.map((book) => book._id) } } },
      { $group: { _id: "$book", averageRating: { $avg: "$rating" }, reviewCount: { $sum: 1 } } },
    ]);
    const reviewMap = new Map(reviewStats.map((item) => [String(item._id), item]));
    const booksWithRatings = books.map((book) => {
      const stats = reviewMap.get(String(book._id));
      return { ...serializeBookImages(book), averageRating: stats?.averageRating || 0, reviewCount: stats?.reviewCount || 0 };
    });

    res.status(200).json({
      success: true,
      count: books.length,
      total,
      page: pageNumber,
      pages: Math.ceil(total / limitNumber),
      books: booksWithRatings,
    });
  } catch (error) {
    console.error("Get Books Error:", error);

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};


// GET SINGLE BOOK
export const getBookById = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;

    if (!id || Array.isArray(id)) {
      res.status(400).json({
        success: false,
        message: "Invalid book identifier",
      });
      return;
    }

    let book = await Book.findOne({
      slug: id,
      isActive: true,
    }).populate("category");

    // Preserve old ID URLs, preferring an exact slug if it resembles an ID.
    if (!book && mongoose.Types.ObjectId.isValid(id)) {
      book = await Book.findOne({ _id: id, isActive: true }).populate("category");
    }

    if (!book) {
      res.status(404).json({
        success: false,
        message: "Book not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      book: serializeBookImages(book),
    });
  } catch (error) {
    console.error("Get Book Error:", error);

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};  



// UPDATE BOOK
export const updateBook = async (
  req: Request,
  res: Response
): Promise<void> => {
  const files = req.files as Express.Multer.File[] | undefined;
  let persisted = false;
  try {
    const { id } = req.params;

    if (!id || Array.isArray(id) || !mongoose.Types.ObjectId.isValid(id)) {
      await cleanupUploadedBookImages(files);
      res.status(400).json({
        success: false,
        message: "Invalid book ID",
      });
      return;
    }


    const book = await Book.findById(id);

    if (!book) {
      await cleanupUploadedBookImages(files);
      res.status(404).json({
        success: false,
        message: "Book not found",
      });
      return;
    }

    const previousImages = getBookImages(book);
    let updatedImages;
    try {
      updatedImages = resolveBookImages(previousImages, files || [], req.body.imageOrder);
    } catch (error) {
      await cleanupUploadedBookImages(files);
      res.status(400).json({ success: false, message: (error as Error).message });
      return;
    }


    const wasUpcoming = book.isUpcoming === true;
    const {
      title,
      slug,
      author,
      publisher,
      isbn,
      description,
      category,
      bookType,
      price,
      salePrice,
      pdfPrice,
      pdfSalePrice,
      stock,
      language,
      pages,
      isActive,
      isFeatured,
      isNewLaunch,
      isUpcoming,
      isDiaryCalendar,
      publicationDate,
    } = req.body;

    if (req.body.bookKind !== undefined) {
      if (!["single", "collection"].includes(req.body.bookKind)) {
        await cleanupUploadedBookImages(files); res.status(400).json({ success: false, message: "Invalid book classification" }); return;
      }
      book.bookKind = req.body.bookKind;
    }
    if (req.body.searchAliases !== undefined) {
      try { book.searchAliases = parseSearchAliases(req.body.searchAliases); } catch (error) { await cleanupUploadedBookImages(files); res.status(400).json({ success: false, message: (error as Error).message }); return; }
    }
    if (title !== undefined) book.title = title.trim();

    if (slug !== undefined) {
      book.slug = slug.toLowerCase().trim();
    }

    if (author !== undefined) book.author = author.trim();

    if (publisher !== undefined) book.publisher = typeof publisher === "string" && publisher.trim() ? publisher.trim() : undefined;

    if (isbn !== undefined) book.isbn = typeof isbn === "string" && isbn.trim() ? isbn.trim().toUpperCase() : undefined;

    if (description !== undefined) {
      book.description = description.trim();
    }

    if (category !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(category)) {
        await cleanupUploadedBookImages(files);
        res.status(400).json({
          success: false,
          message: "Invalid category ID",
        });
        return;
      }

      book.category = category;
    }

    if (bookType !== undefined) book.bookType = bookType;

    if (price !== undefined) book.price = price;

    if (salePrice !== undefined) {
      if (salePrice === "" || salePrice === null) book.salePrice = undefined;
      else {
        const parsedSalePrice = Number(salePrice);
        const regularPrice = Number(price !== undefined ? price : book.price);
        if (!Number.isFinite(parsedSalePrice) || parsedSalePrice <= 0 || parsedSalePrice >= regularPrice) { await cleanupUploadedBookImages(files); res.status(400).json({ success: false, message: "Discount price must be greater than zero and lower than regular price" }); return; }
        book.salePrice = parsedSalePrice;
      }
    }

    if (salePrice !== undefined && salePrice !== "" && (Number(salePrice) <= 0 || Number(salePrice) >= Number(price))) {
      await cleanupUploadedBookImages(files);
      res.status(400).json({ success: false, message: "Discount price must be greater than zero and lower than regular price" });
      return;
    }

    if (pdfPrice !== undefined) book.pdfPrice = pdfPrice === "" || pdfPrice === null ? undefined : Number(pdfPrice);
    if (pdfSalePrice !== undefined) book.pdfSalePrice = pdfSalePrice === "" || pdfSalePrice === null ? undefined : Number(pdfSalePrice);
    try { validatePdfPricing(book); } catch (error) { await cleanupUploadedBookImages(files); res.status(400).json({ success: false, message: (error as Error).message }); return; }
    if (stock !== undefined) book.stock = stock;

    if (language !== undefined) {
      book.language = language.trim();
    }

    if (pages !== undefined) book.pages = pages;

    if (isActive !== undefined) book.isActive = asBoolean(isActive);

    if (isFeatured !== undefined) {
      book.isFeatured = asBoolean(isFeatured);
    }
    if (isNewLaunch !== undefined) book.isNewLaunch = asBoolean(isNewLaunch);
    if (isUpcoming !== undefined) book.isUpcoming = asBoolean(isUpcoming);
    if (isDiaryCalendar !== undefined) book.isDiaryCalendar = asBoolean(isDiaryCalendar);
    if (publicationDate !== undefined) {
      if (publicationDate && (typeof publicationDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(publicationDate) || !Number.isFinite(Date.parse(publicationDate)) || new Date(publicationDate).toISOString().slice(0, 10) !== publicationDate)) { await cleanupUploadedBookImages(files); res.status(400).json({ success: false, message: "Enter a valid publication date" }); return; }
      book.publicationDate = publicationDate || undefined;
    }

    book.images = updatedImages;
    if (typeof book.set === "function") {
      book.set("coverImage", undefined);
    }
    await book.save();
    persisted = true;
    if (wasUpcoming && !book.isUpcoming) {
      void notifyUpcomingBookSubscribers({
        _id: book._id,
        title: book.title,
        author: book.author,
        slug: book.slug,
        bookType: book.bookType,
        price: book.price,
        salePrice: book.salePrice,
        pdfPrice: book.pdfPrice,
        pdfSalePrice: book.pdfSalePrice,
      }).catch((err) => {
        console.error("Upcoming book launch notification error:", err);
      });
    }
    const retainedPublicIds = new Set(updatedImages.map((image) => image.publicId).filter(Boolean));
    await deleteBookImagesFromCloudinary(previousImages.filter((image) => image.publicId && !retainedPublicIds.has(image.publicId)));

    const populatedBook = await book.populate("category");

    res.status(200).json({
      success: true,
      message: "Book updated successfully",
      book: serializeBookImages(populatedBook),
    });
  } catch (error) {
    if (!persisted) await cleanupUploadedBookImages(files);
    console.error("Update Book Error:", error);

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};


// DELETE BOOK
export const deleteBook = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;
    const bookId = Array.isArray(id) ? id[0] : id;

    if (!bookId || !mongoose.Types.ObjectId.isValid(bookId)) {
      res.status(400).json({
        success: false,
        message: "Invalid book ID",
      });
      return;
    }

    const book = await Book.findById(bookId);

    if (!book) {
      res.status(404).json({
        success: false,
        message: "Book not found",
      });
      return;
    }

    // Soft delete
    book.isActive = false;

    await book.save();

    res.status(200).json({
      success: true,
      message: "Book deleted successfully",
    });
  } catch (error) {
    console.error("Delete Book Error:", error);

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export const manageBookRemoval = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const action = req.body?.action;
    if (!id || !mongoose.Types.ObjectId.isValid(id) || !["hide", "delete"].includes(action)) { res.status(400).json({ success: false, message: "Invalid removal request" }); return; }
    const book = await Book.findById(id);
    if (!book) { res.status(404).json({ success: false, message: "Book not found" }); return; }
    if (action === "hide") {
      book.isActive = false; await book.save();
      res.json({ success: true, message: "Book hidden from store" }); return;
    }
    await deleteBookImagesFromCloudinary(getBookImages(book));
    await Cart.updateMany({ "cartItems.book": book._id }, { $pull: { cartItems: { book: book._id } } });
    await Review.deleteMany({ book: book._id });
    await book.deleteOne();
    res.json({ success: true, message: "Book permanently deleted" });
  } catch (error) { console.error("Book removal error:", error); res.status(500).json({ success: false, message: "Unable to remove book" }); }
};
