import { Request, Response } from "express";
import mongoose from "mongoose";

import Address from "../models/Address";
import { AuthRequest } from "../middleware/protect";
import { isValidPhone } from "../utils/validators";

const isValidPostalCode = (postalCode: string): boolean => /^\d{6}$/.test(postalCode.trim());

// CREATE ADDRESS
export const createAddress = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Not authenticated",
      });
      return;
    }

    const {
      fullName,
      phone,
      addressLine1,
      addressLine2,
      city,
      state,
      postalCode,
      country,
      isDefault,
    } = req.body;

    const cleanFullName = String(fullName || "").trim();
    const cleanPhone = String(phone || "").trim();
    const cleanLine1 = String(addressLine1 || "").trim();
    const cleanLine2 = addressLine2 !== undefined ? String(addressLine2).trim() : undefined;
    const cleanCity = String(city || "").trim();
    const cleanState = String(state || "").trim();
    const cleanPostalCode = String(postalCode || "").trim();
    const cleanCountry = String(country || "").trim() || "India";

    if (
      !cleanFullName ||
      !cleanPhone ||
      !cleanLine1 ||
      !cleanCity ||
      !cleanState ||
      !cleanPostalCode
    ) {
      res.status(400).json({
        success: false,
        message:
          "Full name, phone, address, city, state and postal code are required",
      });
      return;
    }

    if (!isValidPhone(cleanPhone)) {
      res.status(400).json({
        success: false,
        message: "Please provide a valid 10-digit phone number",
      });
      return;
    }

    if (!isValidPostalCode(cleanPostalCode)) {
      res.status(400).json({
        success: false,
        message: "Please provide a valid 6-digit postal code",
      });
      return;
    }

    // If this is the first address, make it default
    const addressCount = await Address.countDocuments({
      user: req.user.id,
    });

    const shouldBeDefault =
      addressCount === 0 || isDefault === true;

    // If new address is default, remove default from others
    if (shouldBeDefault) {
      await Address.updateMany(
        { user: req.user.id },
        { $set: { isDefault: false } }
      );
    }

    const address = await Address.create({
      user: req.user.id,
      fullName: cleanFullName,
      phone: cleanPhone,
      addressLine1: cleanLine1,
      addressLine2: cleanLine2,
      city: cleanCity,
      state: cleanState,
      postalCode: cleanPostalCode,
      country: cleanCountry,
      isDefault: shouldBeDefault,
    });

    res.status(201).json({
      success: true,
      message: "Address created successfully",
      address,
    });
  } catch (error) {
    console.error("Create Address Error:", error);

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};


// GET ALL ADDRESSES
export const getAddresses = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Not authenticated",
      });
      return;
    }

    const addresses = await Address.find({
      user: req.user.id,
    }).sort({
      isDefault: -1,
      createdAt: -1,
    });

    res.status(200).json({
      success: true,
      count: addresses.length,
      addresses,
    });
  } catch (error) {
    console.error("Get Addresses Error:", error);

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};


// GET SINGLE ADDRESS
export const getAddressById = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Not authenticated",
      });
      return;
    }

    const { id } = req.params;

    if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({
        success: false,
        message: "Invalid address ID",
      });
      return;
    }

    const address = await Address.findOne({
      _id: id,
      user: req.user.id,
    });

    if (!address) {
      res.status(404).json({
        success: false,
        message: "Address not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      address,
    });
  } catch (error) {
    console.error("Get Address Error:", error);

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};


// UPDATE ADDRESS
export const updateAddress = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Not authenticated",
      });
      return;
    }

    const { id } = req.params;

    if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({
        success: false,
        message: "Invalid address ID",
      });
      return;
    }

    const address = await Address.findOne({
      _id: id,
      user: req.user.id,
    });

    if (!address) {
      res.status(404).json({
        success: false,
        message: "Address not found",
      });
      return;
    }

    const {
      fullName,
      phone,
      addressLine1,
      addressLine2,
      city,
      state,
      postalCode,
      country,
      isDefault,
    } = req.body;

    if (fullName !== undefined) {
      const trimmed = String(fullName).trim();
      if (!trimmed) { res.status(400).json({ success: false, message: "Full name cannot be empty" }); return; }
      address.fullName = trimmed;
    }

    if (phone !== undefined) {
      const trimmed = String(phone).trim();
      if (!isValidPhone(trimmed)) { res.status(400).json({ success: false, message: "Please provide a valid 10-digit phone number" }); return; }
      address.phone = trimmed;
    }

    if (addressLine1 !== undefined) {
      const trimmed = String(addressLine1).trim();
      if (!trimmed) { res.status(400).json({ success: false, message: "Address line 1 cannot be empty" }); return; }
      address.addressLine1 = trimmed;
    }

    if (addressLine2 !== undefined) {
      address.addressLine2 = String(addressLine2).trim();
    }

    if (city !== undefined) {
      const trimmed = String(city).trim();
      if (!trimmed) { res.status(400).json({ success: false, message: "City cannot be empty" }); return; }
      address.city = trimmed;
    }

    if (state !== undefined) {
      const trimmed = String(state).trim();
      if (!trimmed) { res.status(400).json({ success: false, message: "State cannot be empty" }); return; }
      address.state = trimmed;
    }

    if (postalCode !== undefined) {
      const trimmed = String(postalCode).trim();
      if (!isValidPostalCode(trimmed)) { res.status(400).json({ success: false, message: "Please provide a valid 6-digit postal code" }); return; }
      address.postalCode = trimmed;
    }

    if (country !== undefined) {
      const trimmed = String(country).trim();
      if (!trimmed) { res.status(400).json({ success: false, message: "Country cannot be empty" }); return; }
      address.country = trimmed;
    }

    // Make this address default
    if (isDefault === true) {
      await Address.updateMany(
        {
          user: req.user.id,
          _id: { $ne: id },
        },
        {
          $set: { isDefault: false },
        }
      );

      address.isDefault = true;
    }

    if (isDefault === false) {
      address.isDefault = false;
    }

    await address.save();

    res.status(200).json({
      success: true,
      message: "Address updated successfully",
      address,
    });
  } catch (error) {
    console.error("Update Address Error:", error);

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};


// DELETE ADDRESS
export const deleteAddress = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Not authenticated",
      });
      return;
    }

    const { id } = req.params;

    if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({
        success: false,
        message: "Invalid address ID",
      });
      return;
    }

    const address = await Address.findOne({
      _id: id,
      user: req.user.id,
    });

    if (!address) {
      res.status(404).json({
        success: false,
        message: "Address not found",
      });
      return;
    }

    const wasDefault = address.isDefault;

    await address.deleteOne();

    // If deleted address was default,
    // make another address default
    if (wasDefault) {
      const nextAddress = await Address.findOne({
        user: req.user.id,
      }).sort({
        createdAt: -1,
      });

      if (nextAddress) {
        nextAddress.isDefault = true;
        await nextAddress.save();
      }
    }

    res.status(200).json({
      success: true,
      message: "Address deleted successfully",
    });
  } catch (error) {
    console.error("Delete Address Error:", error);

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};


// SET DEFAULT ADDRESS
export const setDefaultAddress = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Not authenticated",
      });
      return;
    }

    const { id } = req.params;

    if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({
        success: false,
        message: "Invalid address ID",
      });
      return;
    }

    const address = await Address.findOne({
      _id: id,
      user: req.user.id,
    });

    if (!address) {
      res.status(404).json({
        success: false,
        message: "Address not found",
      });
      return;
    }

    await Address.updateMany(
      {
        user: req.user.id,
      },
      {
        $set: { isDefault: false },
      }
    );

    address.isDefault = true;

    await address.save();

    res.status(200).json({
      success: true,
      message: "Default address updated",
      address,
    });
  } catch (error) {
    console.error("Set Default Address Error:", error);

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
