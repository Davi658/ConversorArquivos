import React from 'react';
import { HelpCircle, Shield, Sparkles, FileText, CheckCircle, FileSpreadsheet } from 'lucide-react';

export default function SEOContent() {
  return (
    <section className="w-full max-w-6xl mx-auto px-4 py-16 border-t border-slate-800/80 mt-16 text-left">
      
      {/* Article Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
        
        {/* Article 1: WebP & SVG Graphics */}
        <div className="bg-slate-900/40 border border-slate-800/50 rounded-2xl p-6 hover:border-violet-500/30 transition-all duration-300">
          <div className="flex items-center space-x-3 mb-4 text-violet-400">
            <Sparkles className="w-6 h-6" />
            <h2 className="text-lg font-bold text-slate-100">
              WebP & SVG Vector Graphics
            </h2>
          </div>
          <p className="text-slate-350 text-xs leading-relaxed mb-4">
            WebP and scalable vector SVGs offer high compression and quality, but often lack compatibility with legacy design software or document flows.
          </p>
          <p className="text-slate-350 text-xs leading-relaxed mb-4">
            Our tool uses the **HTML5 Canvas API** alongside custom viewBox parsers. By extracting the SVG XML content, injecting absolute viewport dimensions, and mapping coordinates onto a canvas buffer, we convert vector SVGs and WebP assets to lossless PNGs, JPEGs, or WebPs pixel-for-pixel offline in your browser.
          </p>
          <div className="bg-slate-950/50 rounded-xl p-3 border border-slate-800/40 text-[11px] text-slate-400 mt-4">
            <strong className="text-violet-400">Vector Tip:</strong> When converting SVGs to PDF, the vector paths are kept sharp by embedding the graphics rendering context directly without compression artifacting.
          </div>
        </div>

        {/* Article 2: PDF, PPTX & EPUB */}
        <div className="bg-slate-900/40 border border-slate-800/50 rounded-2xl p-6 hover:border-red-500/30 transition-all duration-300">
          <div className="flex items-center space-x-3 mb-4 text-red-400">
            <FileText className="w-6 h-6" />
            <h2 className="text-lg font-bold text-slate-100">
              PDF, PPTX & EPUB Packaging
            </h2>
          </div>
          <p className="text-slate-350 text-xs leading-relaxed mb-4">
            Compiling presentation slide decks or publishing e-books usually forces you to load files onto remote file servers, compromising security.
          </p>
          <p className="text-slate-350 text-xs leading-relaxed mb-4">
            We use **pdf.js** to parse pages, **pptxgenjs** to generate Microsoft PowerPoint presentations dynamically, and **JSZip** to compile standard EPUB packages. PDF pages, text streams, and image collections can be compiled directly into presentation slides, and text sheets package into styled XHTML-based EPUB files locally.
          </p>
          <div className="bg-slate-950/50 rounded-xl p-3 border border-slate-800/40 text-[11px] text-slate-400 mt-4">
            <strong className="text-red-400">E-Book Note:</strong> EPUB e-books compile with custom mimetype entries and metadata container trees, making them instantly compatible with Kindle, Apple Books, and standard e-readers.
          </div>
        </div>

        {/* Article 3: DOCX, XLSX & Structured Data */}
        <div className="bg-slate-900/40 border border-slate-800/50 rounded-2xl p-6 hover:border-emerald-500/30 transition-all duration-300">
          <div className="flex items-center space-x-3 mb-4 text-emerald-440">
            <FileSpreadsheet className="w-6 h-6" />
            <h2 className="text-lg font-bold text-slate-100">
              DOCX, XLSX & Structured Data
            </h2>
          </div>
          <p className="text-slate-350 text-xs leading-relaxed mb-4">
            Office documents and data trees are the backbone of software integrations. Moving between structured JSON/YAML/XML datasets and spreadsheets is historically complex.
          </p>
          <p className="text-slate-350 text-xs leading-relaxed mb-4">
            Using **Mammoth.js**, **docx**, **js-yaml**, and **SheetJS (XLSX)**, PixShift maps rows between Excel spreadsheets and structured data formats. CSV/XLSX worksheets can be exported directly to JSON lists, XML schemas, or clean YAML trees, and raw developer formats compile back into styled sheets.
          </p>
          <div className="bg-slate-950/50 rounded-xl p-3 border border-slate-800/40 text-[11px] text-slate-400 mt-4">
            <strong className="text-emerald-400">Data Tip:</strong> XML datasets are parsed recursively using the browser's native DOMParser, reconstructing flat array structures that map smoothly to Excel cells.
          </div>
        </div>
      </div>

      {/* Benefits Banner */}
      <div className="bg-slate-900/40 border border-slate-800/50 rounded-2xl p-8 mb-16 hover:border-cyan-500/30 transition-all duration-300">
        <div className="flex items-center space-x-3 mb-4 text-cyan-400">
          <Shield className="w-6 h-6" />
          <h2 className="text-xl font-bold text-slate-100">
            Benefits of local client-side file conversions
          </h2>
        </div>
        <p className="text-slate-350 text-sm leading-relaxed mb-4">
          By utilizing modern browser features like JavaScript's `FileReader` and binary buffers, PixShift performs operations locally:
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
          <div className="bg-slate-950/40 border border-slate-850 p-4 rounded-xl">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center space-x-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-400" />
              <span>Zero server delay</span>
            </h3>
            <p className="text-slate-450 text-xs leading-relaxed">
              No uploading or queueing delays. File processing speeds depend strictly on your device CPU.
            </p>
          </div>
          <div className="bg-slate-950/40 border border-slate-850 p-4 rounded-xl">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center space-x-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-400" />
              <span>Convert Offline</span>
            </h3>
            <p className="text-slate-450 text-xs leading-relaxed">
              Once the page is loaded, you can disconnect your internet completely and convert files offline!
            </p>
          </div>
          <div className="bg-slate-950/40 border border-slate-850 p-4 rounded-xl">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center space-x-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-400" />
              <span>Secure Text Extraction</span>
            </h3>
            <p className="text-slate-450 text-xs leading-relaxed">
              Extract raw text elements from searchable PDFs instantly into simple txt format files.
            </p>
          </div>
        </div>
      </div>

      {/* FAQ Section */}
      <div className="bg-slate-900/20 border border-slate-800/40 rounded-3xl p-8 md:p-12">
        <div className="flex items-center space-x-3 mb-8 text-indigo-400 justify-center">
          <HelpCircle className="w-7 h-7" />
          <h2 className="text-2xl font-bold text-slate-100 text-center">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h3 className="text-base font-semibold text-slate-100 mb-2">
              Is my confidential data safe?
            </h3>
            <p className="text-slate-400 text-sm leading-relaxed mb-6">
              Absolutely. Since PixShift runs 100% inside your browser, no documents or image files are uploaded to any server. Your sensitive PDFs, Word docx, and Excel tables remain in your local system memory.
            </p>

            <h3 className="text-base font-semibold text-slate-100 mb-2">
              How does the PDF page-to-image extraction work?
            </h3>
            <p className="text-slate-400 text-sm leading-relaxed mb-6">
              When you choose PNG or JPG for a PDF file, our script reads the document page-by-page, rendering them onto offscreen canvas elements before downloading them bundled inside a single ZIP file.
            </p>

            <h3 className="text-base font-semibold text-slate-100 mb-2">
              How does PDF to Word conversion extract text?
            </h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Our PDF to Word converter reconstructs page layouts by grouping text runs by their physical Y baselines on each page. It then formats these lines as paragraphs inside a Microsoft Word open XML document stream.
            </p>
          </div>

          <div>
            <h3 className="text-base font-semibold text-slate-100 mb-2">
              Can I convert SVG vector files to standard images?
            </h3>
            <p className="text-slate-400 text-sm leading-relaxed mb-6">
              Yes. Drag your `.svg` vector files into the image uploader. We parse the XML source, fetch its viewBox configuration to calculate correct drawing dimensions, and render it onto an offscreen canvas to export to PNG, JPG, or WebP.
            </p>

            <h3 className="text-base font-semibold text-slate-100 mb-2">
              How do XML, JSON, and YAML structured data conversions work?
            </h3>
            <p className="text-slate-450 text-sm leading-relaxed mb-6">
              Any uploaded `.json`, `.xml`, `.yaml`, or `.yml` files are parsed client-side using JavaScript parsers (such as `DOMParser` and `js-yaml`). The data is flattened into a standard JS object row stream and serialized into CSV, Excel worksheets, or other structured files.
            </p>

            <h3 className="text-base font-semibold text-slate-100 mb-2">
              Why are my downloaded files compressed into a ZIP?
            </h3>
            <p className="text-slate-450 text-sm leading-relaxed">
              When extracting multiple pages from a PDF, or downloading multiple converted files at once, we compress them into a single `.zip` file using `JSZip` to prevent triggering multiple browser download dialog blocks.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
