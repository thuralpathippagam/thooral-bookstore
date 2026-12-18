import { surfaces } from "../design-system/theme/surfaces";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Box, IconButton, InputBase, Paper, Typography } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import { useNavigate } from "react-router-dom";
import { getBooks, type Book } from "../services/bookService";
import { getBookUrl } from "../utils/bookUrl";
import { getBookImages, cloudinaryImageUrl } from "../utils/bookImages";

export default function HeaderSearch({ initialQuery }: { initialQuery: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [composing, setComposing] = useState(false);
  const [active, setActive] = useState(-1);
  const [result, setResult] = useState<{ query: string; books: Book[]; error?: boolean } | null>(null);
  const controller = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const navigate = useNavigate();
  const term = query.trim();
  const open = focused && !dismissed && !composing && term.length >= 2;
  const current = result?.query === term ? result : null;
  const books = current?.books || [];

  useEffect(() => {
    if (!open) return;
    const request = new AbortController();
    controller.current = request;
    const timer = window.setTimeout(() => {
      void getBooks({ search: term, limit: 6 }, request.signal).then(data => {
        if (!request.signal.aborted) setResult({ query: term, books: data.books });
      }).catch(() => {
        if (!request.signal.aborted) setResult({ query: term, books: [], error: true });
      });
    }, 300);
    return () => { window.clearTimeout(timer); request.abort(); };
  }, [term, open]);

  const change = (value: string) => {
    controller.current?.abort();
    setQuery(value);
    setResult(null);
    setActive(-1);
    setDismissed(false);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (composing) return;
    setDismissed(true);
    navigate(open && active >= 0 && books[active] ? getBookUrl(books[active]) : term ? `/books?search=${encodeURIComponent(term)}` : "/books");
  };
  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (composing || event.nativeEvent.isComposing || event.keyCode === 229) {
      if (event.key === "Enter") event.preventDefault();
      return;
    }
    if (event.key === "Escape") { setDismissed(true); setActive(-1); }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setDismissed(false);
      if (books.length) setActive(index => event.key === "ArrowDown" ? (index + 1) % books.length : (index <= 0 ? books.length - 1 : index - 1));
    }
  };

  return <Box sx={{ position: "relative" }} onFocus={() => setFocused(true)} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) { setFocused(false); setActive(-1); }
  }}>
    <Box component="form" role="search" onSubmit={submit} sx={{ display: "flex", alignItems: "center", height: 44, border: "1px solid #DED8CA", borderRadius: "10px", bgcolor: surfaces.subtle, overflow: "hidden", "&:focus-within": { borderColor: "primary.main" } }}>
      <InputBase inputRef={input} value={query} onChange={event => change(event.target.value)} onKeyDown={keyDown}
        onCompositionStart={() => { controller.current?.abort(); setComposing(true); }} onCompositionEnd={() => setComposing(false)}
        placeholder="நூல் பெயர் அல்லது ஆசிரியரைத் தேடுங்கள்" inputProps={{ maxLength: 200, role: "combobox", "aria-label": "நூல் பெயர் அல்லது ஆசிரியர் பெயரால் தேடுங்கள்", "aria-autocomplete": "list", "aria-expanded": open, "aria-controls": open ? listId : undefined, "aria-activedescendant": open && books[active] ? `${listId}-${active}` : undefined, autoComplete: "off" }}
        sx={{ flex: 1, minWidth: 0, pl: 1.5, fontSize: 13 }} />
      {query && <IconButton type="button" aria-label="தேடலை அழிக்க" onClick={() => { change(""); input.current?.focus(); }} size="small"><CloseIcon sx={{ fontSize: 17 }} /></IconButton>}
      <IconButton type="submit" aria-label="தேடுக" sx={{ width: 46, height: "100%", borderRadius: 0, bgcolor: "primary.main", color: "white", "&:hover": { bgcolor: "primary.dark" } }}><SearchIcon /></IconButton>
    </Box>
    {open && <Paper elevation={5} sx={{ position: "absolute", top: "100%", mt: 0.5, left: 0, right: 0, zIndex: 1300, maxHeight: 420, overflowY: "auto" }}>
      <Box role="status" sx={{ px: 2, py: 1, fontSize: 12, color: "text.secondary" }}>{!current ? "தேடுகிறது…" : current.error ? "பரிந்துரைகளை ஏற்ற முடியவில்லை. அனைத்து முடிவுகளையும் காண Enter அழுத்தவும்." : books.length ? "↑ ↓ தேர்வு செய்ய · Enter திறக்க" : "பொருந்தும் நூல்கள் இல்லை. வேறு பெயர் அல்லது ஆசிரியரைத் தேடுங்கள்."}</Box>
      <Box component="ul" role="listbox" id={listId} aria-label="நூல் பரிந்துரைகள்" sx={{ listStyle: "none", m: 0, p: 0 }}>
        {books.map((book, index) => <Box component="li" role="option" aria-selected={active === index} id={`${listId}-${index}`} key={book._id}
          onMouseDown={event => event.preventDefault()} onMouseMove={() => setActive(index)} onClick={() => { setDismissed(true); navigate(getBookUrl(book)); }}
          sx={{ display: "flex", gap: 1.5, p: 1.5, cursor: "pointer", bgcolor: active === index ? "action.selected" : undefined, "&:hover": { bgcolor: "action.hover" } }}>
          {getBookImages(book)[0]?.url && <Box component="img" src={cloudinaryImageUrl(getBookImages(book)[0].url, 96)} alt="" loading="lazy" sx={{ width: 34, height: 48, objectFit: "contain" }} />}
          <Box sx={{ minWidth: 0 }}><Typography sx={{ fontSize: 13, fontWeight: 600 }}>{book.title}</Typography><Typography sx={{ fontSize: 12, color: "text.secondary" }}>{book.author}</Typography></Box>
        </Box>)}
      </Box>
      <Box component="button" type="button" onClick={() => { setDismissed(true); navigate(`/books?search=${encodeURIComponent(term)}`); }} sx={{ width: "100%", p: 1.5, bgcolor: "transparent", color: "primary.main", fontWeight: 600, fontSize: 13, border: 0, borderTop: `1px solid ${surfaces.border}`, cursor: "pointer", "&:hover": { bgcolor: "action.hover" } }}>அனைத்துத் தேடல் முடிவுகளையும் காண்க</Box>
    </Paper>}
  </Box>;
}
