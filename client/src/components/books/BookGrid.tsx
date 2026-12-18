import { Box } from "@mui/material";
import type { Book } from "../../services/bookService";
import BookCard from "./BookCard";

const BookGrid = ({ books }: { books: Book[] }) => (
  <Box
  sx={{
    display: "grid",
    gridTemplateColumns: {
      xs: "repeat(2, minmax(0, 1fr))",
      sm: "repeat(3, minmax(0, 1fr))",
      md: "repeat(4, minmax(0, 1fr))",
      lg: "repeat(5, minmax(0, 1fr))",
    },
    gap: {
      xs: 1.5,
      sm: 2,
      md: 2.5,
    },
  }}
>
  {books.map((book) => (
    <BookCard
      key={book._id}
      book={book}
    />
  ))}
</Box>
);

export default BookGrid;
