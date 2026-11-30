"""Check the fixed-layout public PDF and its linked evidence."""
from pathlib import Path
from pypdf import PdfReader

reader = PdfReader("public/resume.pdf")
assert len(reader.pages) == 1
page = reader.pages[0]
assert (float(page.mediabox.width), float(page.mediabox.height)) == (612.0, 792.0)
text = page.extract_text()
for phrase in ("Shreyas Prakash Lohia", "EDUCATION", "TECHNICAL SKILLS", "PROJECTS",
               "9,000/9,000 jobs", "125/125 passing integration tests", "ACHIEVEMENTS", "RELEVANT COURSEWORK"):
    assert phrase in text, phrase
assert "gmail.com" not in text and "citizen" not in text.lower()
urls = [a.get_object()["/A"]["/URI"] for a in page["/Annots"]]
assert len(urls) == 9 and all(url.startswith("https://") for url in urls)
assert not any("mailto:" in url for url in urls)
assert "résumé" not in Path("public/index.html").read_text().lower()
print("Public resume: one US Letter page, selectable text, nine clickable links, no private email or citizenship.")
