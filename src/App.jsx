import React, { useState, useEffect, useRef } from 'react';
import { 
  Upload, 
  Image as ImageIcon, 
  Trash2, 
  RefreshCw, 
  Download, 
  CheckCircle2, 
  AlertCircle, 
  Settings, 
  Sliders, 
  FileArchive,
  ShieldCheck,
  FileText,
  FileCode,
  FileSpreadsheet
} from 'lucide-react';
import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import * as pdfjsLib from 'pdfjs-dist';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import * as docx from 'docx';
import * as yaml from 'js-yaml';
import pptxgen from 'pptxgenjs';
import AdPlaceholder from './components/AdPlaceholder';
import InterstitialModal from './components/InterstitialModal';
import SEOContent from './components/SEOContent';

import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?worker';

// Setup pdf.js worker locally using a Vite worker constructor
pdfjsLib.GlobalWorkerOptions.workerPort = new pdfjsWorker();

export default function App() {
  const [files, setFiles] = useState([]);
  const [globalFormat, setGlobalFormat] = useState('webp');
  const [globalQuality, setGlobalQuality] = useState(85);
  const [isProcessingAll, setIsProcessingAll] = useState(false);
  
  // Interstitial Modal States
  const [interstitial, setInterstitial] = useState({
    isOpen: false,
    fileName: '',
    onComplete: () => {}
  });

  const fileInputRef = useRef(null);

  // Clean up Object URLs on unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      files.forEach(fileItem => {
        if (fileItem.preview) URL.revokeObjectURL(fileItem.preview);
        if (fileItem.convertedUrl) URL.revokeObjectURL(fileItem.convertedUrl);
      });
    };
  }, []);

  // Helper to format byte sizes
  const formatSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Extract base name without extension
  const getBaseName = (fileName) => {
    return fileName.substring(0, fileName.lastIndexOf('.')) || fileName;
  };

  // Translate simple extensions to MIME types
  const getMimeType = (format) => {
    switch (format.toLowerCase()) {
      case 'png': return 'image/png';
      case 'jpg':
      case 'jpeg': return 'image/jpeg';
      case 'webp': return 'image/webp';
      default: return 'image/png';
    }
  };

  // Add files to state and detect file category
  const handleFilesAdded = (newFileList) => {
    const validExtensions = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'pdf', 'txt', 'md', 'docx', 'xlsx', 'csv', 'svg', 'json', 'xml', 'yaml', 'yml'];
    const addedItems = [];

    Array.from(newFileList).forEach(file => {
      const ext = file.name.substring(file.name.lastIndexOf('.') + 1).toLowerCase();
      
      if (!validExtensions.includes(ext)) {
        alert(`File "${file.name}" is not supported. Supported extensions: PNG, JPG, JPEG, WEBP, GIF, BMP, SVG, PDF, TXT, MD, DOCX, XLSX, CSV, JSON, XML, YAML.`);
        return;
      }

      // Size checks for browser stability
      if (file.size > 100 * 1024 * 1024) {
        alert(`File "${file.name}" is too large (${formatSize(file.size)}). Client-side conversion is capped at 100MB to prevent browser crashes.`);
        return;
      } else if (file.size > 35 * 1024 * 1024) {
        const confirmLarge = window.confirm(`File "${file.name}" is relatively large (${formatSize(file.size)}). Processing this client-side might cause short browser lags. Do you want to load it?`);
        if (!confirmLarge) return;
      }

      // Categorize
      let category = 'IMAGE';
      let defaultTarget = 'webp';
      let preview = '';

      if (ext === 'pdf') {
        category = 'PDF';
        defaultTarget = 'png'; // Default: Extract pages to PNG images
      } else if (ext === 'txt' || ext === 'md') {
        category = 'TEXT';
        defaultTarget = 'pdf'; // Default: Convert Text to PDF document
      } else if (ext === 'docx') {
        category = 'WORD';
        defaultTarget = 'pdf'; // Default: Convert Word to PDF
      } else if (ext === 'xlsx') {
        category = 'EXCEL';
        defaultTarget = 'csv'; // Default: Convert Excel to CSV sheet
      } else if (ext === 'csv') {
        category = 'TEXT';
        defaultTarget = 'xlsx'; // Default: Convert CSV to Excel worksheet
      } else if (['json', 'xml', 'yaml', 'yml'].includes(ext)) {
        category = 'DATA';
        defaultTarget = 'xlsx'; // Default: Convert structured data to Excel spreadsheet
      } else {
        // IMAGE category (handles png, jpg, jpeg, webp, gif, bmp, svg)
        preview = URL.createObjectURL(file);
        if (ext === 'webp') {
          defaultTarget = 'png'; // WebP to PNG by default
        }
      }

      addedItems.push({
        id: Math.random().toString(36).substring(2, 9) + Date.now(),
        file,
        name: file.name,
        size: file.size,
        type: file.type,
        category,
        preview,
        targetFormat: defaultTarget,
        quality: 85,
        status: 'idle', // idle, converting, success, error
        progress: 0,
        convertedBlob: null,
        convertedUrl: null,
        convertedSize: 0,
        errorMsg: ''
      });
    });

    if (addedItems.length > 0) {
      setFiles(prev => [...prev, ...addedItems]);
    }
  };

  // Remove individual file and revoke its object URLs
  const removeFile = (id) => {
    setFiles(prev => {
      const target = prev.find(f => f.id === id);
      if (target) {
        if (target.preview) URL.revokeObjectURL(target.preview);
        if (target.convertedUrl) URL.revokeObjectURL(target.convertedUrl);
      }
      return prev.filter(f => f.id !== id);
    });
  };

  // Remove all files
  const clearAllFiles = () => {
    files.forEach(f => {
      if (f.preview) URL.revokeObjectURL(f.preview);
      if (f.convertedUrl) URL.revokeObjectURL(f.convertedUrl);
    });
    setFiles([]);
  };

  // Handle Dropzone drag events
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesAdded(e.dataTransfer.files);
      e.dataTransfer.clearData();
    }
  };

  // Update properties of a single file item
  const updateFileItem = (id, updates) => {
    setFiles(prev => prev.map(item => {
      if (item.id === id) {
        // Revoke old conversion URL if it is being overwritten/re-converted
        if (updates.convertedUrl && item.convertedUrl && updates.convertedUrl !== item.convertedUrl) {
          URL.revokeObjectURL(item.convertedUrl);
        }
        return { ...item, ...updates };
      }
      return item;
    }));
  };

  // Helper functions to handle changes and reset file conversion state
  const changeItemFormat = (id, newFormat) => {
    setFiles(prev => prev.map(item => {
      if (item.id === id) {
        if (item.convertedUrl) {
          URL.revokeObjectURL(item.convertedUrl);
        }
        return {
          ...item,
          targetFormat: newFormat,
          status: 'idle',
          progress: 0,
          convertedBlob: null,
          convertedUrl: null,
          convertedSize: 0,
          errorMsg: ''
        };
      }
      return item;
    }));
  };

  const changeItemQuality = (id, newQuality) => {
    setFiles(prev => prev.map(item => {
      if (item.id === id) {
        if (item.convertedUrl) {
          URL.revokeObjectURL(item.convertedUrl);
        }
        return {
          ...item,
          quality: newQuality,
          status: 'idle',
          progress: 0,
          convertedBlob: null,
          convertedUrl: null,
          convertedSize: 0,
          errorMsg: ''
        };
      }
      return item;
    }));
  };

  // Context-aware Batch Target apply
  const applyGlobalFormat = (format) => {
    setGlobalFormat(format);
    setFiles(prev => prev.map(item => {
      let target = format;
      if (item.category === 'PDF') {
        // PDF options: png, jpg, webp, txt, docx, pptx
        if (format === 'pdf') target = 'png';
        else if (!['png', 'jpg', 'webp', 'txt', 'docx', 'pptx'].includes(format)) target = 'png';
      } else if (item.category === 'TEXT') {
        // TEXT options: pdf, html, txt, docx, epub, pptx, xlsx, json, xml, yaml
        const isCsv = item.name.toLowerCase().endsWith('.csv');
        if (['xlsx', 'json', 'xml', 'yaml'].includes(format)) {
          target = isCsv ? format : 'pdf';
        } else if (['webp', 'png', 'jpg'].includes(format)) {
          target = 'pdf';
        } else if (!['pdf', 'html', 'txt', 'docx', 'epub', 'pptx'].includes(format)) {
          target = 'pdf';
        }
      } else if (item.category === 'IMAGE') {
        // IMAGE options: webp, png, jpg, pdf, docx, pptx
        if (['txt', 'html', 'csv', 'json', 'xml', 'yaml'].includes(format)) target = 'pdf';
        else if (!['webp', 'png', 'jpg', 'pdf', 'docx', 'pptx'].includes(format)) target = 'webp';
      } else if (item.category === 'WORD') {
        // WORD options: pdf, html, txt, pptx
        if (['pdf', 'html', 'txt', 'pptx'].includes(format)) target = format;
        else if (['webp', 'png', 'jpg'].includes(format)) target = 'pdf';
        else target = 'txt';
      } else if (item.category === 'EXCEL') {
        // EXCEL options: csv, html, json, xml, yaml, pdf
        if (['csv', 'html', 'json', 'xml', 'yaml', 'pdf'].includes(format)) target = format;
        else if (format === 'txt') target = 'csv';
        else target = 'pdf';
      } else if (item.category === 'DATA') {
        // DATA options: xlsx, csv, json, xml, yaml
        if (!['xlsx', 'csv', 'json', 'xml', 'yaml'].includes(format)) target = 'xlsx';
      }

      // Reset the file if target format changed OR it was already converted
      const targetChanged = item.targetFormat !== target;
      if (targetChanged || item.status === 'success') {
        if (item.convertedUrl) {
          URL.revokeObjectURL(item.convertedUrl);
        }
        return {
          ...item,
          targetFormat: target,
          status: 'idle',
          progress: 0,
          convertedBlob: null,
          convertedUrl: null,
          convertedSize: 0,
          errorMsg: ''
        };
      }
      return item;
    }));
  };

  const applyGlobalQuality = (quality) => {
    setGlobalQuality(quality);
    setFiles(prev => prev.map(item => {
      const qualityChanged = item.quality !== quality;
      if (qualityChanged || item.status === 'success') {
        if (item.convertedUrl) {
          URL.revokeObjectURL(item.convertedUrl);
        }
        return {
          ...item,
          quality,
          status: 'idle',
          progress: 0,
          convertedBlob: null,
          convertedUrl: null,
          convertedSize: 0,
          errorMsg: ''
        };
      }
      return item;
    }));
  };

  // Load SVG content and ensure it has width/height attributes for standard canvas rendering
  const loadSvgToImage = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target.result;
        try {
          const parser = new DOMParser();
          const doc = parser.parseFromString(text, 'image/svg+xml');
          const svgEl = doc.querySelector('svg');
          if (svgEl) {
            let w = svgEl.getAttribute('width');
            let h = svgEl.getAttribute('height');
            const viewBox = svgEl.getAttribute('viewBox');
            
            if ((!w || !h) && viewBox) {
              const parts = viewBox.split(/\s+/);
              if (parts.length === 4) {
                w = parts[2];
                h = parts[3];
                svgEl.setAttribute('width', w);
                svgEl.setAttribute('height', h);
              }
            }
            
            const serialized = new XMLSerializer().serializeToString(doc);
            const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
            const blobUrl = URL.createObjectURL(svgBlob);
            
            const img = new Image();
            img.onload = () => {
              URL.revokeObjectURL(blobUrl);
              resolve(img);
            };
            img.onerror = () => {
              URL.revokeObjectURL(blobUrl);
              reject(new Error("Failed to decode SVG image"));
            };
            img.src = blobUrl;
          } else {
            reject(new Error("Invalid SVG content"));
          }
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error("Failed to read SVG file"));
      reader.readAsText(file);
    });
  };

  // Abstract image loading (handles traditional formats + SVG vector graphics)
  const loadImageElement = (fileItem) => {
    if (fileItem.name.toLowerCase().endsWith('.svg')) {
      return loadSvgToImage(fileItem.file);
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Image decode failed"));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error("Failed to read image file"));
      reader.readAsDataURL(fileItem.file);
    });
  };

  // Conversion Logic for Images to Images (Canvas)
  const convertImageToImage = (fileItem) => {
    return new Promise((resolve) => {
      updateFileItem(fileItem.id, { progress: 30 });
      loadImageElement(fileItem).then((img) => {
        updateFileItem(fileItem.id, { progress: 70 });
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error("Could not create 2D canvas context");
          
          ctx.drawImage(img, 0, 0);
          
          const mimeType = getMimeType(fileItem.targetFormat);
          const qualityValue = fileItem.targetFormat === 'png' ? undefined : (fileItem.quality / 100);

          canvas.toBlob((blob) => {
            if (blob) {
              const convertedUrl = URL.createObjectURL(blob);
              updateFileItem(fileItem.id, {
                status: 'success',
                progress: 100,
                convertedBlob: blob,
                convertedUrl: convertedUrl,
                convertedSize: blob.size
              });
              resolve({ success: true });
            } else {
              throw new Error("Failed to encode Canvas to Blob");
            }
          }, mimeType, qualityValue);
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message });
          resolve({ success: false });
        }
      }).catch(err => {
        updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Image loading failed' });
        resolve({ success: false });
      });
    });
  };

  // Conversion Logic for Images to PDF
  const convertImageToPdf = (fileItem) => {
    return new Promise((resolve) => {
      updateFileItem(fileItem.id, { progress: 30 });
      loadImageElement(fileItem).then((img) => {
        updateFileItem(fileItem.id, { progress: 70 });
        try {
          const pdf = new jsPDF({
            orientation: img.naturalWidth > img.naturalHeight ? 'landscape' : 'portrait',
            unit: 'px',
            format: [img.naturalWidth, img.naturalHeight]
          });
          
          pdf.addImage(img, 'PNG', 0, 0, img.naturalWidth, img.naturalHeight);
          const pdfBlob = pdf.output('blob');
          const convertedUrl = URL.createObjectURL(pdfBlob);

          updateFileItem(fileItem.id, {
            status: 'success',
            progress: 100,
            convertedBlob: pdfBlob,
            convertedUrl: convertedUrl,
            convertedSize: pdfBlob.size
          });
          resolve({ success: true });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message });
          resolve({ success: false });
        }
      }).catch(err => {
        updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Image loading failed' });
        resolve({ success: false });
      });
    });
  };

  // Conversion Logic for PDF to Images (ZIP)
  const convertPdfToImages = (fileItem) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const typedarray = new Uint8Array(e.target.result);
          const loadingTask = pdfjsLib.getDocument({ data: typedarray });
          
          loadingTask.promise.then(async (pdf) => {
            const numPages = pdf.numPages;
            
            // Check page count constraint
            if (numPages > 50) {
              const confirmHeavy = window.confirm(`This PDF has ${numPages} pages. Converting this entirely in your browser might take some time and slow down your device. Do you want to continue?`);
              if (!confirmHeavy) {
                updateFileItem(fileItem.id, { status: 'idle', progress: 0 });
                resolve({ success: false });
                return;
              }
            }

            const zip = new JSZip();
            const format = fileItem.targetFormat;
            const mimeType = getMimeType(format);

            for (let pageNum = 1; pageNum <= numPages; pageNum++) {
              const stepProgress = Math.min(95, Math.round(15 + (pageNum / numPages) * 75));
              updateFileItem(fileItem.id, { progress: stepProgress });

              const page = await pdf.getPage(pageNum);
              const viewport = page.getViewport({ scale: 1.5 }); // Crisp 1.5x scale
              
              const canvas = document.createElement('canvas');
              canvas.width = viewport.width;
              canvas.height = viewport.height;
              const ctx = canvas.getContext('2d');
              if (!ctx) throw new Error("Could not acquire 2D canvas context");

              await page.render({ canvasContext: ctx, viewport: viewport }).promise;

              const qualityValue = format === 'png' ? undefined : (fileItem.quality / 100);
              const pageBlob = await new Promise((resolveBlob) => {
                canvas.toBlob((b) => resolveBlob(b), mimeType, qualityValue);
              });

              if (pageBlob) {
                const padPageNum = String(pageNum).padStart(3, '0');
                zip.file(`page_${padPageNum}.${format}`, pageBlob);
              }
            }

            updateFileItem(fileItem.id, { progress: 95 });

            const zipBlob = await zip.generateAsync({ type: 'blob' });
            const convertedUrl = URL.createObjectURL(zipBlob);

            updateFileItem(fileItem.id, {
              status: 'success',
              progress: 100,
              convertedBlob: zipBlob,
              convertedUrl: convertedUrl,
              convertedSize: zipBlob.size
            });
            resolve({ success: true });
          }).catch(err => {
            updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Failed parsing PDF' });
            resolve({ success: false });
          });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message });
          resolve({ success: false });
        }
      };
      reader.onerror = () => {
        updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: 'Failed to read PDF' });
        resolve({ success: false });
      };
      reader.readAsArrayBuffer(fileItem.file);
    });
  };

  // Rebuild Y-coordinate layout from PDF.js items to construct lines
  const rebuildPdfTextLayout = (items) => {
    const lines = {};
    items.forEach(item => {
      if (!item.str || !item.transform || item.transform.length < 6) return;
      
      let foundY = null;
      const currentY = item.transform[5];
      // Group Y baselines within a 4-unit height threshold
      for (const keyY in lines) {
        if (Math.abs(parseFloat(keyY) - currentY) < 4) {
          foundY = keyY;
          break;
        }
      }
      if (foundY !== null) {
        lines[foundY].push(item);
      } else {
        lines[currentY] = [item];
      }
    });

    // Sort lines by Y coordinate descending
    const sortedYKeys = Object.keys(lines).map(Number).sort((a, b) => b - a);
    const lineTexts = sortedYKeys.map(yKey => {
      const lineItems = lines[yKey];
      // Sort items within the line by X coordinate ascending
      lineItems.sort((a, b) => a.transform[4] - b.transform[4]);
      
      let lineStr = '';
      lineItems.forEach((item, idx) => {
        if (idx > 0 && !lineStr.endsWith(' ') && !item.str.startsWith(' ')) {
          lineStr += ' ';
        }
        lineStr += item.str;
      });
      return lineStr;
    });

    return lineTexts.join('\n');
  };

  // Conversion Logic for PDF to Text (TXT)
  const convertPdfToText = (fileItem) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const typedarray = new Uint8Array(e.target.result);
          const loadingTask = pdfjsLib.getDocument({ data: typedarray });
          
          loadingTask.promise.then(async (pdf) => {
            const numPages = pdf.numPages;
            let fullText = `=== EXTRACTED TEXT FROM ${fileItem.name.toUpperCase()} ===\n`;
            fullText += `Extracted on: ${new Date().toLocaleString()}\n`;
            fullText += `Total Pages: ${numPages}\n\n`;

            for (let pageNum = 1; pageNum <= numPages; pageNum++) {
              const stepProgress = Math.min(95, Math.round(15 + (pageNum / numPages) * 80));
              updateFileItem(fileItem.id, { progress: stepProgress });

              const page = await pdf.getPage(pageNum);
              const textContent = await page.getTextContent();
              const pageText = rebuildPdfTextLayout(textContent.items);

              fullText += `--- PAGE ${pageNum} ---\n`;
              fullText += pageText + '\n\n';
            }

            const textBlob = new Blob([fullText], { type: 'text/plain;charset=utf-8' });
            const convertedUrl = URL.createObjectURL(textBlob);

            updateFileItem(fileItem.id, {
              status: 'success',
              progress: 100,
              convertedBlob: textBlob,
              convertedUrl: convertedUrl,
              convertedSize: textBlob.size
            });
            resolve({ success: true });
          }).catch(err => {
            updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Failed parsing PDF' });
            resolve({ success: false });
          });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message });
          resolve({ success: false });
        }
      };
      reader.onerror = () => {
        updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: 'Failed to read PDF buffer' });
        resolve({ success: false });
      };
      reader.readAsArrayBuffer(fileItem.file);
    });
  };

  // Conversion Logic for Text to PDF
  const convertTextToPdf = (fileItem) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          updateFileItem(fileItem.id, { progress: 40 });
          const textContent = e.target.result;
          
          const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4'
          });
          
          // Layout margins for A4 (210mm x 297mm)
          const margin = 20;
          const limitWidth = 170; // 210 - 20*2
          const heightPageLimit = 277; // 297 - 20
          const initialY = 20;
          
          const rawLines = textContent.split(/\r?\n/);
          updateFileItem(fileItem.id, { progress: 75 });
          
          let y = initialY;
          rawLines.forEach((line) => {
            const trimmed = line.trim();
            let fontSize = 10.5;
            let isBold = false;
            let textToPrint = line;

            if (trimmed.startsWith('# ')) {
              fontSize = 16;
              isBold = true;
              textToPrint = trimmed.substring(2);
            } else if (trimmed.startsWith('## ')) {
              fontSize = 14;
              isBold = true;
              textToPrint = trimmed.substring(3);
            } else if (trimmed.startsWith('### ')) {
              fontSize = 12;
              isBold = true;
              textToPrint = trimmed.substring(4);
            }

            pdf.setFontSize(fontSize);
            pdf.setFont("Helvetica", isBold ? "bold" : "normal");
            const heightLine = isBold ? (fontSize * 0.45) : 5.5;

            const subLines = pdf.splitTextToSize(textToPrint, limitWidth);
            subLines.forEach((subLine) => {
              if (y + heightLine > heightPageLimit) {
                pdf.addPage();
                y = initialY;
              }
              pdf.text(subLine, margin, y);
              y += heightLine;
            });
            y += isBold ? 2 : 1; // spacing
          });

          const pdfBlob = pdf.output('blob');
          const convertedUrl = URL.createObjectURL(pdfBlob);

          updateFileItem(fileItem.id, {
            status: 'success',
            progress: 100,
            convertedBlob: pdfBlob,
            convertedUrl: convertedUrl,
            convertedSize: pdfBlob.size
          });
          resolve({ success: true });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message });
          resolve({ success: false });
        }
      };
      reader.onerror = () => {
        updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: 'Failed to read text' });
        resolve({ success: false });
      };
      reader.readAsText(fileItem.file);
    });
  };

  // Conversion Logic for Text to HTML
  const convertTextToHtml = (fileItem) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          updateFileItem(fileItem.id, { progress: 40 });
          const rawText = e.target.result;
          
          // Escape HTML tags to prevent arbitrary execution
          const escaped = rawText
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");

          const paragraphs = escaped
            .split(/\n\r?\n/)
            .map(para => `<p style="margin-bottom: 1.25em; line-height: 1.6;">${para.replace(/\n/g, '<br>')}</p>`)
            .join('');

          const htmlString = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>PixShift Document - ${fileItem.name}</title>
  <style>
    body {
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      line-height: 1.5;
      color: #1f2937;
      background-color: #f3f4f6;
      margin: 0;
      padding: 3rem 1.5rem;
    }
    .paper {
      max-width: 68ch;
      margin: 0 auto;
      background: white;
      padding: 3rem;
      border-radius: 12px;
      box-shadow: 0 4px 10px rgba(0,0,0,0.05);
    }
    h1 {
      font-size: 1.75rem;
      color: #111827;
      margin-top: 0;
      margin-bottom: 2rem;
      border-bottom: 1px solid #e5e7eb;
      padding-bottom: 0.75rem;
    }
  </style>
</head>
<body>
  <div class="paper">
    <h1>${fileItem.name}</h1>
    <div>${paragraphs}</div>
  </div>
</body>
</html>
          `.trim();

          const htmlBlob = new Blob([htmlString], { type: 'text/html;charset=utf-8' });
          const convertedUrl = URL.createObjectURL(htmlBlob);

          updateFileItem(fileItem.id, {
            status: 'success',
            progress: 100,
            convertedBlob: htmlBlob,
            convertedUrl: convertedUrl,
            convertedSize: htmlBlob.size
          });
          resolve({ success: true });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message });
          resolve({ success: false });
        }
      };
      reader.readAsText(fileItem.file);
    });
  };

  // Conversion Logic for Text to Plain Text
  const convertTextToText = (fileItem) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          updateFileItem(fileItem.id, { progress: 50 });
          const text = e.target.result;
          const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
          const convertedUrl = URL.createObjectURL(blob);
          updateFileItem(fileItem.id, {
            status: 'success',
            progress: 100,
            convertedBlob: blob,
            convertedUrl: convertedUrl,
            convertedSize: blob.size
          });
          resolve({ success: true });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message });
          resolve({ success: false });
        }
      };
      reader.readAsText(fileItem.file);
    });
  };

  // Conversion Logic for Word (.docx) to HTML
  const convertDocxToHtml = (fileItem) => {
    return new Promise((resolve) => {
      updateFileItem(fileItem.id, { status: 'converting', progress: 20 });
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          updateFileItem(fileItem.id, { progress: 50 });
          const arrayBuffer = e.target.result;
          
          const result = await mammoth.convertToHtml({ arrayBuffer: arrayBuffer });
          const htmlBody = result.value;
          
          updateFileItem(fileItem.id, { progress: 80 });

          const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Converted Document - ${fileItem.name}</title>
  <style>
    body {
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      line-height: 1.6;
      color: #333333;
      background-color: #f7f7f7;
      margin: 0;
      padding: 3rem 1.5rem;
    }
    .container {
      max-width: 70ch;
      margin: 0 auto;
      background: white;
      padding: 3rem;
      border-radius: 8px;
      box-shadow: 0 4px 6px rgba(0,0,0,0.05);
    }
    h1 {
      font-size: 2rem;
      color: #111827;
      border-bottom: 2px solid #e5e7eb;
      padding-bottom: 0.5rem;
      margin-top: 0;
      margin-bottom: 2rem;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>${getBaseName(fileItem.name)}</h1>
    <div>${htmlBody}</div>
  </div>
</body>
</html>
          `.trim();

          const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
          const convertedUrl = URL.createObjectURL(blob);

          updateFileItem(fileItem.id, {
            status: 'success',
            progress: 100,
            convertedBlob: blob,
            convertedUrl: convertedUrl,
            convertedSize: blob.size
          });
          resolve({ success: true });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Word to HTML failed' });
          resolve({ success: false });
        }
      };
      reader.onerror = () => {
        updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: 'Failed to read file' });
        resolve({ success: false });
      };
      reader.readAsArrayBuffer(fileItem.file);
    });
  };

  // Conversion Logic for Word (.docx) to PDF
  const convertDocxToPdf = (fileItem) => {
    return new Promise((resolve) => {
      updateFileItem(fileItem.id, { status: 'converting', progress: 20 });
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          updateFileItem(fileItem.id, { progress: 50 });
          const arrayBuffer = e.target.result;
          
          const result = await mammoth.extractRawText({ arrayBuffer: arrayBuffer });
          const text = result.value;
          
          updateFileItem(fileItem.id, { progress: 75 });
          
          const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4'
          });
          
          pdf.setFont("Helvetica", "normal");
          pdf.setFontSize(10.5);
          
          const margin = 20;
          const limitWidth = 170;
          const heightPageLimit = 277;
          const initialY = 20;
          const heightLine = 5.5;

          const lines = pdf.splitTextToSize(text, limitWidth);
          
          let y = initialY;
          lines.forEach((line) => {
            if (y + heightLine > heightPageLimit) {
              pdf.addPage();
              y = initialY;
            }
            pdf.text(line, margin, y);
            y += heightLine;
          });

          const pdfBlob = pdf.output('blob');
          const convertedUrl = URL.createObjectURL(pdfBlob);

          updateFileItem(fileItem.id, {
            status: 'success',
            progress: 100,
            convertedBlob: pdfBlob,
            convertedUrl: convertedUrl,
            convertedSize: pdfBlob.size
          });
          resolve({ success: true });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Word to PDF failed' });
          resolve({ success: false });
        }
      };
      reader.onerror = () => {
        updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: 'Failed to read file' });
        resolve({ success: false });
      };
      reader.readAsArrayBuffer(fileItem.file);
    });
  };

  // Conversion Logic for Word (.docx) to Text
  const convertDocxToText = (fileItem) => {
    return new Promise((resolve) => {
      updateFileItem(fileItem.id, { status: 'converting', progress: 20 });
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          updateFileItem(fileItem.id, { progress: 50 });
          const arrayBuffer = e.target.result;
          
          const result = await mammoth.extractRawText({ arrayBuffer: arrayBuffer });
          const text = result.value;
          
          updateFileItem(fileItem.id, { progress: 80 });

          const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
          const convertedUrl = URL.createObjectURL(blob);

          updateFileItem(fileItem.id, {
            status: 'success',
            progress: 100,
            convertedBlob: blob,
            convertedUrl: convertedUrl,
            convertedSize: blob.size
          });
          resolve({ success: true });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Word to Text failed' });
          resolve({ success: false });
        }
      };
      reader.onerror = () => {
        updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: 'Failed to read file' });
        resolve({ success: false });
      };
      reader.readAsArrayBuffer(fileItem.file);
    });
  };

  // Conversion Logic for Excel (.xlsx) to CSV
  const convertXlsxToCsv = (fileItem) => {
    return new Promise((resolve) => {
      updateFileItem(fileItem.id, { status: 'converting', progress: 20 });
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          updateFileItem(fileItem.id, { progress: 50 });
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          
          updateFileItem(fileItem.id, { progress: 80 });
          const csv = XLSX.utils.sheet_to_csv(worksheet);

          const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
          const convertedUrl = URL.createObjectURL(blob);

          updateFileItem(fileItem.id, {
            status: 'success',
            progress: 100,
            convertedBlob: blob,
            convertedUrl: convertedUrl,
            convertedSize: blob.size
          });
          resolve({ success: true });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Excel to CSV failed' });
          resolve({ success: false });
        }
      };
      reader.readAsArrayBuffer(fileItem.file);
    });
  };

  // Conversion Logic for Excel (.xlsx) to HTML table
  const convertXlsxToHtml = (fileItem) => {
    return new Promise((resolve) => {
      updateFileItem(fileItem.id, { status: 'converting', progress: 20 });
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          updateFileItem(fileItem.id, { progress: 50 });
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          
          let htmlContent = '';
          updateFileItem(fileItem.id, { progress: 80 });

          workbook.SheetNames.forEach((sheetName) => {
            const worksheet = workbook.Sheets[sheetName];
            const rawHtml = XLSX.utils.sheet_to_html(worksheet);
            
            htmlContent += `
              <div style="margin-bottom: 3rem;">
                <h2 style="color: #4f46e5; border-bottom: 2px solid #e5e7eb; padding-bottom: 0.5rem; font-size: 1.25rem; margin-top: 0;">Sheet: ${sheetName}</h2>
                <div style="overflow-x: auto; background: white; padding: 1rem; border-radius: 8px; border: 1px solid #e5e7eb;">
                  ${rawHtml}
                </div>
              </div>
            `;
          });

          const finalHtml = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Converted Spreadsheet - ${fileItem.name}</title>
  <style>
    body {
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background-color: #f9fafb;
      margin: 0;
      padding: 2.5rem 1.5rem;
      color: #1f2937;
    }
    .wrapper {
      max-width: 1000px;
      margin: 0 auto;
    }
    h1 {
      font-size: 1.75rem;
      color: #111827;
      margin-top: 0;
      margin-bottom: 2rem;
    }
    table {
      border-collapse: collapse;
      width: 100%;
      font-size: 0.875rem;
      text-align: left;
    }
    th, td {
      border: 1px solid #e5e7eb;
      padding: 0.625rem 0.75rem;
    }
    tr:nth-child(even) {
      background-color: #f9fafb;
    }
    th {
      background-color: #f3f4f6;
      font-weight: 600;
      color: #374151;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <h1>${getBaseName(fileItem.name)}</h1>
    ${htmlContent}
  </div>
</body>
</html>
          `.trim();

          const blob = new Blob([finalHtml], { type: 'text/html;charset=utf-8' });
          const convertedUrl = URL.createObjectURL(blob);

          updateFileItem(fileItem.id, {
            status: 'success',
            progress: 100,
            convertedBlob: blob,
            convertedUrl: convertedUrl,
            convertedSize: blob.size
          });
          resolve({ success: true });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Excel to HTML failed' });
          resolve({ success: false });
        }
      };
      reader.readAsArrayBuffer(fileItem.file);
    });
  };

  // Conversion Logic for Excel (.xlsx) to JSON extraction
  const convertXlsxToJson = (fileItem) => {
    return new Promise((resolve) => {
      updateFileItem(fileItem.id, { status: 'converting', progress: 20 });
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          updateFileItem(fileItem.id, { progress: 50 });
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          
          const result = {};
          workbook.SheetNames.forEach((sheetName) => {
            const worksheet = workbook.Sheets[sheetName];
            result[sheetName] = XLSX.utils.sheet_to_json(worksheet);
          });
          
          updateFileItem(fileItem.id, { progress: 80 });
          const jsonString = JSON.stringify(result, null, 2);

          const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
          const convertedUrl = URL.createObjectURL(blob);

          updateFileItem(fileItem.id, {
            status: 'success',
            progress: 100,
            convertedBlob: blob,
            convertedUrl: convertedUrl,
            convertedSize: blob.size
          });
          resolve({ success: true });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Excel to JSON failed' });
          resolve({ success: false });
        }
      };
      reader.readAsArrayBuffer(fileItem.file);
    });
  };

  // Conversion Logic for Excel (.xlsx) to PDF (landscape table mapping)
  const convertXlsxToPdf = (fileItem) => {
    return new Promise((resolve) => {
      updateFileItem(fileItem.id, { status: 'converting', progress: 20 });
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          updateFileItem(fileItem.id, { progress: 50 });
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          
          const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
          
          updateFileItem(fileItem.id, { progress: 75 });
          
          const pdf = new jsPDF({
            orientation: 'landscape',
            unit: 'mm',
            format: 'a4'
          });
          
          pdf.setFont("Helvetica", "normal");
          pdf.setFontSize(8);
          
          const margin = 10;
          const pageHeight = 210;
          const initialY = 15;
          let y = initialY;
          const lineHeight = 5;
          
          pdf.setFontSize(12);
          pdf.setFont("Helvetica", "bold");
          pdf.text(`Spreadsheet: ${firstSheetName}`, margin, y);
          y += 10;
          pdf.setFontSize(8);
          pdf.setFont("Helvetica", "normal");

          rows.forEach((row) => {
            if (y + lineHeight > pageHeight - margin) {
              pdf.addPage();
              y = initialY;
            }
            
            let lineString = '';
            row.forEach((cellVal) => {
              const cellStr = cellVal !== undefined && cellVal !== null ? String(cellVal) : '';
              lineString += cellStr.substring(0, 15).padEnd(18, ' ');
            });
            
            pdf.text(lineString, margin, y);
            y += lineHeight;
          });

          const pdfBlob = pdf.output('blob');
          const convertedUrl = URL.createObjectURL(pdfBlob);

          updateFileItem(fileItem.id, {
            status: 'success',
            progress: 100,
            convertedBlob: pdfBlob,
            convertedUrl: convertedUrl,
            convertedSize: pdfBlob.size
          });
          resolve({ success: true });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Excel to PDF failed' });
          resolve({ success: false });
        }
      };
      reader.readAsArrayBuffer(fileItem.file);
    });
  };

  // Conversion Logic for Image to Word (.docx)
  const convertImageToDocx = (fileItem) => {
    return new Promise((resolve) => {
      updateFileItem(fileItem.id, { status: 'converting', progress: 30 });
      loadImageElement(fileItem).then(async (img) => {
        updateFileItem(fileItem.id, { progress: 60 });
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error("Could not create canvas context");
          ctx.drawImage(img, 0, 0);
          
          const pngBlob = await new Promise((resolveBlob) => {
            canvas.toBlob((b) => resolveBlob(b), 'image/png');
          });
          if (!pngBlob) throw new Error("Canvas export failed");
          
          const arrayBuffer = await pngBlob.arrayBuffer();
          
          // Limit image width inside the Word doc to 600px max (printable page bounds)
          const maxW = 600;
          let w = img.naturalWidth;
          let h = img.naturalHeight;
          if (w > maxW) {
            h = (maxW / w) * h;
            w = maxW;
          }

          const doc = new docx.Document({
            sections: [
              {
                properties: {},
                children: [
                  new docx.Paragraph({
                    children: [
                      new docx.ImageRun({
                        data: arrayBuffer,
                        transformation: {
                          width: w,
                          height: h
                        },
                        type: 'png'
                      })
                    ]
                  })
                ]
              }
            ]
          });

          updateFileItem(fileItem.id, { progress: 85 });
          const docxBlob = await docx.Packer.toBlob(doc);
          const convertedUrl = URL.createObjectURL(docxBlob);
          
          updateFileItem(fileItem.id, {
            status: 'success',
            progress: 100,
            convertedBlob: docxBlob,
            convertedUrl: convertedUrl,
            convertedSize: docxBlob.size
          });
          resolve({ success: true });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Image to DOCX failed' });
          resolve({ success: false });
        }
      }).catch(err => {
        updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Image loading failed' });
        resolve({ success: false });
      });
    });
  };

  // Conversion Logic for Text to Word (.docx) with Markdown Support
  const convertTextToDocx = (fileItem) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          updateFileItem(fileItem.id, { status: 'converting', progress: 30 });
          const textContent = e.target.result;
          
          const lines = textContent.split(/\r?\n/);
          const paragraphs = lines.map(line => {
            const trimmed = line.trim();
            if (trimmed.startsWith('# ')) {
              return new docx.Paragraph({
                children: [
                  new docx.TextRun({
                    text: trimmed.substring(2),
                    bold: true,
                    size: 32, // 16pt
                    font: "Arial"
                  })
                ],
                spacing: { before: 240, after: 120 }
              });
            } else if (trimmed.startsWith('## ')) {
              return new docx.Paragraph({
                children: [
                  new docx.TextRun({
                    text: trimmed.substring(3),
                    bold: true,
                    size: 28, // 14pt
                    font: "Arial"
                  })
                ],
                spacing: { before: 180, after: 100 }
              });
            } else if (trimmed.startsWith('### ')) {
              return new docx.Paragraph({
                children: [
                  new docx.TextRun({
                    text: trimmed.substring(4),
                    bold: true,
                    size: 24, // 12pt
                    font: "Arial"
                  })
                ],
                spacing: { before: 120, after: 80 }
              });
            } else {
              const textChildren = [];
              const regex = /\*\*(.*?)\*\*/g;
              let lastIndex = 0;
              let match;
              while ((match = regex.exec(line)) !== null) {
                if (match.index > lastIndex) {
                  textChildren.push(new docx.TextRun({
                    text: line.substring(lastIndex, match.index),
                    size: 22,
                    font: "Calibri"
                  }));
                }
                textChildren.push(new docx.TextRun({
                  text: match[1],
                  bold: true,
                  size: 22,
                  font: "Calibri"
                }));
                lastIndex = regex.lastIndex;
              }
              if (lastIndex < line.length) {
                textChildren.push(new docx.TextRun({
                  text: line.substring(lastIndex),
                  size: 22,
                  font: "Calibri"
                }));
              }
              return new docx.Paragraph({
                children: textChildren,
                spacing: { after: 120 }
              });
            }
          });

          updateFileItem(fileItem.id, { progress: 70 });

          const doc = new docx.Document({
            sections: [
              {
                properties: {},
                children: paragraphs
              }
            ]
          });

          const docxBlob = await docx.Packer.toBlob(doc);
          const convertedUrl = URL.createObjectURL(docxBlob);
          
          updateFileItem(fileItem.id, {
            status: 'success',
            progress: 100,
            convertedBlob: docxBlob,
            convertedUrl: convertedUrl,
            convertedSize: docxBlob.size
          });
          resolve({ success: true });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Text to DOCX failed' });
          resolve({ success: false });
        }
      };
      reader.onerror = () => {
        updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: 'File read failed' });
        resolve({ success: false });
      };
      reader.readAsText(fileItem.file);
    });
  };

  // Conversion Logic for PDF to Word (.docx)
  const convertPdfToDocx = (fileItem) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const typedarray = new Uint8Array(e.target.result);
          const loadingTask = pdfjsLib.getDocument({ data: typedarray });
          
          loadingTask.promise.then(async (pdf) => {
            const numPages = pdf.numPages;
            
            if (numPages > 50) {
              const confirmHeavy = window.confirm(`This PDF has ${numPages} pages. Converting this entirely in your browser might take some time and slow down your device. Do you want to continue?`);
              if (!confirmHeavy) {
                updateFileItem(fileItem.id, { status: 'idle', progress: 0 });
                resolve({ success: false });
                return;
              }
            }

            const docParagraphs = [];
            docParagraphs.push(
              new docx.Paragraph({
                children: [
                  new docx.TextRun({
                    text: `Extracted from PDF: ${fileItem.name}`,
                    bold: true,
                    size: 28,
                    font: "Calibri"
                  })
                ],
                spacing: { after: 360 }
              })
            );

            for (let pageNum = 1; pageNum <= numPages; pageNum++) {
              const stepProgress = Math.min(95, Math.round(15 + (pageNum / numPages) * 75));
              updateFileItem(fileItem.id, { progress: stepProgress });

              const page = await pdf.getPage(pageNum);
              const textContent = await page.getTextContent();
              const pageLines = rebuildPdfTextLayout(textContent.items).split('\n');

              docParagraphs.push(
                new docx.Paragraph({
                  children: [
                    new docx.TextRun({
                      text: `--- PAGE ${pageNum} ---`,
                      bold: true,
                      size: 18,
                      font: "Calibri",
                      color: "4f46e5"
                    })
                  ],
                  spacing: { before: 240, after: 120 }
                })
              );

              pageLines.forEach(lineText => {
                docParagraphs.push(
                  new docx.Paragraph({
                    children: [
                      new docx.TextRun({
                        text: lineText,
                        size: 22,
                        font: "Calibri"
                      })
                    ],
                    spacing: { after: 120 }
                  })
                );
              });
            }

            updateFileItem(fileItem.id, { progress: 95 });

            const doc = new docx.Document({
              sections: [
                {
                  properties: {},
                  children: docParagraphs
                }
              ]
            });

            const docxBlob = await docx.Packer.toBlob(doc);
            const convertedUrl = URL.createObjectURL(docxBlob);

            updateFileItem(fileItem.id, {
              status: 'success',
              progress: 100,
              convertedBlob: docxBlob,
              convertedUrl: convertedUrl,
              convertedSize: docxBlob.size
            });
            resolve({ success: true });
          }).catch(err => {
            updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Failed parsing PDF' });
            resolve({ success: false });
          });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message });
          resolve({ success: false });
        }
      };
      reader.onerror = () => {
        updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: 'Failed to read PDF buffer' });
        resolve({ success: false });
      };
      reader.readAsArrayBuffer(fileItem.file);
    });
  };

  // Conversion Logic for CSV (TEXT) to Excel (.xlsx)
  const convertCsvToXlsx = (fileItem) => {
    return new Promise((resolve) => {
      updateFileItem(fileItem.id, { status: 'converting', progress: 30 });
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          updateFileItem(fileItem.id, { progress: 60 });
          const csvText = e.target.result;
          
          const workbook = XLSX.read(csvText, { type: 'string' });
          updateFileItem(fileItem.id, { progress: 85 });
          
          const out = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
          const blob = new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
          const convertedUrl = URL.createObjectURL(blob);

          updateFileItem(fileItem.id, {
            status: 'success',
            progress: 100,
            convertedBlob: blob,
            convertedUrl: convertedUrl,
            convertedSize: blob.size
          });
          resolve({ success: true });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'CSV to Excel failed' });
          resolve({ success: false });
        }
      };
      reader.readAsText(fileItem.file);
    });
  };

  // Conversion Logic for Image to PowerPoint (.pptx)
  const convertImageToPptx = (fileItem) => {
    return new Promise((resolve) => {
      updateFileItem(fileItem.id, { status: 'converting', progress: 30 });
      loadImageElement(fileItem).then(async (img) => {
        updateFileItem(fileItem.id, { progress: 60 });
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error("Could not create canvas context");
          ctx.drawImage(img, 0, 0);
          const dataUrl = canvas.toDataURL('image/png');

          const pptx = new pptxgen();
          const slide = pptx.addSlide();
          slide.addImage({
            data: dataUrl,
            x: 0,
            y: 0,
            w: 10,
            h: 5.625,
            sizing: { type: 'contain', w: 10, h: 5.625 }
          });

          updateFileItem(fileItem.id, { progress: 85 });
          const pptxBlob = await pptx.write({ outputType: 'blob' });
          const convertedUrl = URL.createObjectURL(pptxBlob);

          updateFileItem(fileItem.id, {
            status: 'success',
            progress: 100,
            convertedBlob: pptxBlob,
            convertedUrl: convertedUrl,
            convertedSize: pptxBlob.size
          });
          resolve({ success: true });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Image to PPTX failed' });
          resolve({ success: false });
        }
      }).catch(err => {
        updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Image loading failed' });
        resolve({ success: false });
      });
    });
  };

  // Conversion Logic for Text to PowerPoint (.pptx)
  const convertTextToPptx = (fileItem) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          updateFileItem(fileItem.id, { status: 'converting', progress: 30 });
          const text = e.target.result;
          const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);
          
          const pptx = new pptxgen();
          const linesPerSlide = 6;
          for (let i = 0; i < lines.length; i += linesPerSlide) {
            const slideLines = lines.slice(i, i + linesPerSlide);
            const slide = pptx.addSlide();
            
            slide.addText(`Document: ${fileItem.name} (Part ${Math.floor(i / linesPerSlide) + 1})`, {
              x: 0.5,
              y: 0.4,
              w: 9.0,
              h: 0.6,
              fontSize: 16,
              bold: true,
              color: '4f46e5'
            });

            const bullets = slideLines.map(line => ({ text: line, options: { bullet: true, fontSize: 13, color: '1f2937' } }));
            slide.addText(bullets, {
              x: 0.5,
              y: 1.2,
              w: 9.0,
              h: 4.0,
              valign: 'top'
            });
          }

          updateFileItem(fileItem.id, { progress: 85 });
          const pptxBlob = await pptx.write({ outputType: 'blob' });
          const convertedUrl = URL.createObjectURL(pptxBlob);

          updateFileItem(fileItem.id, {
            status: 'success',
            progress: 100,
            convertedBlob: pptxBlob,
            convertedUrl: convertedUrl,
            convertedSize: pptxBlob.size
          });
          resolve({ success: true });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Text to PPTX failed' });
          resolve({ success: false });
        }
      };
      reader.readAsText(fileItem.file);
    });
  };

  // Conversion Logic for PDF to PowerPoint (.pptx)
  const convertPdfToPptx = (fileItem) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const typedarray = new Uint8Array(e.target.result);
          const loadingTask = pdfjsLib.getDocument({ data: typedarray });
          
          loadingTask.promise.then(async (pdf) => {
            const numPages = pdf.numPages;
            
            if (numPages > 50) {
              const confirmHeavy = window.confirm(`This PDF has ${numPages} pages. Converting this entirely in your browser might take some time and slow down your device. Do you want to continue?`);
              if (!confirmHeavy) {
                updateFileItem(fileItem.id, { status: 'idle', progress: 0 });
                resolve({ success: false });
                return;
              }
            }

            const pptx = new pptxgen();

            for (let pageNum = 1; pageNum <= numPages; pageNum++) {
              const stepProgress = Math.min(95, Math.round(15 + (pageNum / numPages) * 75));
              updateFileItem(fileItem.id, { progress: stepProgress });

              const page = await pdf.getPage(pageNum);
              const textContent = await page.getTextContent();
              const pageLines = rebuildPdfTextLayout(textContent.items).split('\n').filter(line => line.trim().length > 0);

              const slide = pptx.addSlide();
              slide.addText(`PDF Page ${pageNum}`, {
                x: 0.5,
                y: 0.4,
                w: 9.0,
                h: 0.6,
                fontSize: 16,
                bold: true,
                color: '4f46e5'
              });

              const bullets = pageLines.slice(0, 10).map(line => ({ text: line, options: { bullet: true, fontSize: 12, color: '1f2937' } }));
              slide.addText(bullets, {
                x: 0.5,
                y: 1.2,
                w: 9.0,
                h: 4.0,
                valign: 'top'
              });
            }

            updateFileItem(fileItem.id, { progress: 95 });
            const pptxBlob = await pptx.write({ outputType: 'blob' });
            const convertedUrl = URL.createObjectURL(pptxBlob);

            updateFileItem(fileItem.id, {
              status: 'success',
              progress: 100,
              convertedBlob: pptxBlob,
              convertedUrl: convertedUrl,
              convertedSize: pptxBlob.size
            });
            resolve({ success: true });
          }).catch(err => {
            updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Failed parsing PDF' });
            resolve({ success: false });
          });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message });
          resolve({ success: false });
        }
      };
      reader.onerror = () => {
        updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: 'Failed to read PDF buffer' });
        resolve({ success: false });
      };
      reader.readAsArrayBuffer(fileItem.file);
    });
  };

  // Conversion Logic for Word (.docx) to PowerPoint (.pptx)
  const convertDocxToPptx = (fileItem) => {
    return new Promise((resolve) => {
      updateFileItem(fileItem.id, { status: 'converting', progress: 30 });
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          updateFileItem(fileItem.id, { progress: 50 });
          const arrayBuffer = e.target.result;
          
          const result = await mammoth.extractRawText({ arrayBuffer: arrayBuffer });
          const text = result.value;
          const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);
          
          const pptx = new pptxgen();
          const linesPerSlide = 6;
          for (let i = 0; i < lines.length; i += linesPerSlide) {
            const slideLines = lines.slice(i, i + linesPerSlide);
            const slide = pptx.addSlide();
            
            slide.addText(`Document: ${fileItem.name} (Part ${Math.floor(i / linesPerSlide) + 1})`, {
              x: 0.5,
              y: 0.4,
              w: 9.0,
              h: 0.6,
              fontSize: 16,
              bold: true,
              color: '4f46e5'
            });

            const bullets = slideLines.map(line => ({ text: line, options: { bullet: true, fontSize: 13, color: '1f2937' } }));
            slide.addText(bullets, {
              x: 0.5,
              y: 1.2,
              w: 9.0,
              h: 4.0,
              valign: 'top'
            });
          }

          updateFileItem(fileItem.id, { progress: 85 });
          const pptxBlob = await pptx.write({ outputType: 'blob' });
          const convertedUrl = URL.createObjectURL(pptxBlob);

          updateFileItem(fileItem.id, {
            status: 'success',
            progress: 100,
            convertedBlob: pptxBlob,
            convertedUrl: convertedUrl,
            convertedSize: pptxBlob.size
          });
          resolve({ success: true });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Word to PPTX failed' });
          resolve({ success: false });
        }
      };
      reader.onerror = () => {
        updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: 'Failed to read file' });
        resolve({ success: false });
      };
      reader.readAsArrayBuffer(fileItem.file);
    });
  };

  // Conversion Logic for Text to EPUB e-book using JSZip
  const convertTextToEpub = (fileItem) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          updateFileItem(fileItem.id, { status: 'converting', progress: 30 });
          const text = e.target.result;
          
          const escapeHtml = (unsafe) => {
            return unsafe
              .replace(/&/g, "&amp;")
              .replace(/</g, "&lt;")
              .replace(/>/g, "&gt;")
              .replace(/"/g, "&quot;")
              .replace(/'/g, "&#039;");
          };

          const cleanTitle = escapeHtml(getBaseName(fileItem.name));
          const paragraphs = text
            .split(/\r?\n/)
            .filter(para => para.trim().length > 0)
            .map(para => `<p>${escapeHtml(para)}</p>`)
            .join('\n');

          updateFileItem(fileItem.id, { progress: 60 });

          const zip = new JSZip();
          zip.file('mimetype', 'application/epub+zip', { compression: "STORE" });
          zip.file('META-INF/container.xml', `<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`);

          zip.file('OEBPS/content.opf', `<?xml version="2.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="BookID" version="2.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf">
    <dc:title>${cleanTitle}</dc:title>
    <dc:language>en</dc:language>
    <dc:identifier id="BookID">urn:uuid:pixshift-uuid-${Date.now()}</dc:identifier>
    <dc:creator>PixShift Universal</dc:creator>
  </metadata>
  <manifest>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    <item id="text" href="text.xhtml" media-type="application/xhtml+xml"/>
  </manifest>
  <spine toc="ncx">
    <itemref idref="text"/>
  </spine>
</package>`);

          zip.file('OEBPS/toc.ncx', `<?xml version="2.0" encoding="UTF-8"?>
<!DOCTYPE ncx PUBLIC "-//NISO//DTD ncx 2005-1//EN" "http://www.daisy.org/z3986/2005/ncx-2005-1.dtd">
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="urn:uuid:pixshift-uuid-${Date.now()}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle>
    <text>${cleanTitle}</text>
  </docTitle>
  <navMap>
    <navPoint id="navpoint-1" playOrder="1">
      <navLabel>
        <text>Content</text>
      </navLabel>
      <content src="text.xhtml"/>
    </navPoint>
  </navMap>
</ncx>`);

          zip.file('OEBPS/text.xhtml', `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.1//EN" "http://www.w3.org/TR/xhtml11/DTD/xhtml11.dtd">
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
  <title>${cleanTitle}</title>
  <style type="text/css">
    body { font-family: sans-serif; padding: 1.5em; line-height: 1.6; color: #111; }
    h1 { text-align: center; color: #333; margin-bottom: 1.5em; font-size: 1.8em; }
    p { margin-bottom: 1.2em; text-indent: 1em; text-align: justify; }
  </style>
</head>
<body>
  <h1>${cleanTitle}</h1>
  ${paragraphs}
</body>
</html>`);

          updateFileItem(fileItem.id, { progress: 85 });
          const epubBlob = await zip.generateAsync({ type: 'blob' });
          const convertedUrl = URL.createObjectURL(epubBlob);

          updateFileItem(fileItem.id, {
            status: 'success',
            progress: 100,
            convertedBlob: epubBlob,
            convertedUrl: convertedUrl,
            convertedSize: epubBlob.size
          });
          resolve({ success: true });
        } catch (err) {
          updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Text to EPUB failed' });
          resolve({ success: false });
        }
      };
      reader.readAsText(fileItem.file);
    });
  };

  // Heuristic parser for repeating XML row structures
  const parseXmlData = (xmlText) => {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, "application/xml");
    const parseError = xmlDoc.querySelector("parsererror");
    if (parseError) throw new Error("Invalid XML file structure");
    
    const records = [];
    const root = xmlDoc.documentElement;
    const rootChildren = Array.from(root.children);
    if (rootChildren.length > 0) {
      rootChildren.forEach(child => {
        const record = {};
        let hasData = false;
        Array.from(child.children).forEach(subchild => {
          record[subchild.nodeName] = subchild.textContent;
          hasData = true;
        });
        if (!hasData) {
          record[child.nodeName] = child.textContent;
        }
        records.push(record);
      });
    } else {
      records.push({ [root.nodeName]: root.textContent });
    }
    return records;
  };

  // Structured XML tabular node generator
  const generateXmlData = (records, rootName = "root", rowName = "row") => {
    let xmlString = `<?xml version="1.0" encoding="UTF-8"?>\n<${rootName}>\n`;
    records.forEach(rec => {
      xmlString += `  <${rowName}>\n`;
      for (const key in rec) {
        if (rec.hasOwnProperty(key)) {
          const cleanKey = key.replace(/[^a-zA-Z0-9_-]/g, "_");
          const cleanVal = String(rec[key])
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&apos;");
          xmlString += `    <${cleanKey}>${cleanVal}</${cleanKey}>\n`;
        }
      }
      xmlString += `  </${rowName}>\n`;
    });
    xmlString += `</${rootName}>`;
    return xmlString;
  };

  // Parse structured file bytes into dynamic JavaScript row objects
  const parseToJsObject = async (fileItem) => {
    const ext = fileItem.name.substring(fileItem.name.lastIndexOf('.') + 1).toLowerCase();
    
    if (ext === 'xlsx') {
      const arrayBuffer = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = () => reject(new Error("File read failed"));
        reader.readAsArrayBuffer(fileItem.file);
      });
      const data = new Uint8Array(arrayBuffer);
      const workbook = XLSX.read(data, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      return XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
    }

    const text = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = () => reject(new Error("File read failed"));
      reader.readAsText(fileItem.file);
    });

    if (ext === 'json') {
      const parsed = JSON.parse(text);
      return Array.isArray(parsed) ? parsed : [parsed];
    } else if (ext === 'yaml' || ext === 'yml') {
      const parsed = yaml.load(text);
      return Array.isArray(parsed) ? parsed : [parsed];
    } else if (ext === 'xml') {
      return parseXmlData(text);
    } else if (ext === 'csv') {
      const workbook = XLSX.read(text, { type: 'string' });
      const sheetName = workbook.SheetNames[0];
      return XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
    }
    throw new Error("Unsupported input data format");
  };

  // Serialize JavaScript objects back to text blobs (JSON, XML, YAML, CSV, Excel)
  const serializeFromJsObject = (records, targetFormat) => {
    if (targetFormat === 'json') {
      return new Blob([JSON.stringify(records, null, 2)], { type: 'application/json;charset=utf-8' });
    } else if (targetFormat === 'yaml' || targetFormat === 'yml') {
      return new Blob([yaml.dump(records)], { type: 'text/yaml;charset=utf-8' });
    } else if (targetFormat === 'xml') {
      const xmlString = generateXmlData(records);
      return new Blob([xmlString], { type: 'application/xml;charset=utf-8' });
    } else if (targetFormat === 'csv') {
      const worksheet = XLSX.utils.json_to_sheet(records);
      const csv = XLSX.utils.sheet_to_csv(worksheet);
      return new Blob([csv], { type: 'text/csv;charset=utf-8' });
    } else if (targetFormat === 'xlsx') {
      const worksheet = XLSX.utils.json_to_sheet(records);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Sheet1");
      const out = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    }
    throw new Error("Unsupported target data format");
  };

  // Universal Data Converter routing
  const convertData = (fileItem) => {
    return new Promise(async (resolve) => {
      try {
        updateFileItem(fileItem.id, { status: 'converting', progress: 30 });
        const records = await parseToJsObject(fileItem);
        
        updateFileItem(fileItem.id, { progress: 70 });
        const blob = serializeFromJsObject(records, fileItem.targetFormat);
        const convertedUrl = URL.createObjectURL(blob);

        updateFileItem(fileItem.id, {
          status: 'success',
          progress: 100,
          convertedBlob: blob,
          convertedUrl: convertedUrl,
          convertedSize: blob.size
        });
        resolve({ success: true });
      } catch (err) {
        updateFileItem(fileItem.id, { status: 'error', progress: 0, errorMsg: err.message || 'Data conversion failed' });
        resolve({ success: false });
      }
    });
  };

  // Router for conversions
  const processConversion = (fileItem) => {
    if (fileItem.category === 'IMAGE') {
      if (fileItem.targetFormat === 'pdf') {
        return convertImageToPdf(fileItem);
      } else if (fileItem.targetFormat === 'docx') {
        return convertImageToDocx(fileItem);
      } else if (fileItem.targetFormat === 'pptx') {
        return convertImageToPptx(fileItem);
      } else {
        return convertImageToImage(fileItem);
      }
    } else if (fileItem.category === 'PDF') {
      if (fileItem.targetFormat === 'txt') {
        return convertPdfToText(fileItem);
      } else if (fileItem.targetFormat === 'docx') {
        return convertPdfToDocx(fileItem);
      } else if (fileItem.targetFormat === 'pptx') {
        return convertPdfToPptx(fileItem);
      } else {
        return convertPdfToImages(fileItem);
      }
    } else if (fileItem.category === 'TEXT') {
      if (fileItem.targetFormat === 'pdf') {
        return convertTextToPdf(fileItem);
      } else if (fileItem.targetFormat === 'html') {
        return convertTextToHtml(fileItem);
      } else if (fileItem.targetFormat === 'docx') {
        return convertTextToDocx(fileItem);
      } else if (fileItem.targetFormat === 'epub') {
        return convertTextToEpub(fileItem);
      } else if (fileItem.targetFormat === 'pptx') {
        return convertTextToPptx(fileItem);
      } else if (['xlsx', 'json', 'xml', 'yaml'].includes(fileItem.targetFormat)) {
        return convertData(fileItem);
      } else {
        return convertTextToText(fileItem);
      }
    } else if (fileItem.category === 'WORD') {
      if (fileItem.targetFormat === 'html') {
        return convertDocxToHtml(fileItem);
      } else if (fileItem.targetFormat === 'pdf') {
        return convertDocxToPdf(fileItem);
      } else if (fileItem.targetFormat === 'pptx') {
        return convertDocxToPptx(fileItem);
      } else {
        return convertDocxToText(fileItem);
      }
    } else if (fileItem.category === 'EXCEL') {
      if (fileItem.targetFormat === 'csv') {
        return convertXlsxToCsv(fileItem);
      } else if (fileItem.targetFormat === 'html') {
        return convertXlsxToHtml(fileItem);
      } else if (['json', 'xml', 'yaml'].includes(fileItem.targetFormat)) {
        return convertData(fileItem);
      } else {
        return convertXlsxToPdf(fileItem);
      }
    } else if (fileItem.category === 'DATA') {
      return convertData(fileItem);
    }
    return Promise.resolve({ success: false, error: 'Unknown file category' });
  };

  // Convert individual file
  const convertSingle = async (id) => {
    const item = files.find(f => f.id === id);
    if (!item) return;
    await processConversion(item);
  };

  // Convert all files in queue (supports complete re-conversion)
  const convertAll = async () => {
    setIsProcessingAll(true);

    const allDone = files.every(f => f.status === 'success' || f.status === 'error');

    // Revoke old object URLs and reset statuses
    const updatedFiles = files.map(item => {
      if (allDone || item.status !== 'success') {
        if (item.convertedUrl) {
          URL.revokeObjectURL(item.convertedUrl);
        }
        return {
          ...item,
          status: 'idle',
          progress: 0,
          convertedBlob: null,
          convertedUrl: null,
          convertedSize: 0,
          errorMsg: ''
        };
      }
      return item;
    });

    setFiles(updatedFiles);

    // Process sequentially
    for (const item of updatedFiles) {
      if (allDone || item.status !== 'success') {
        await processConversion(item);
      }
    }
    setIsProcessingAll(false);
  };

  // Download single item
  const downloadSingle = (item) => {
    if (!item.convertedUrl || !item.convertedBlob) return;

    const baseName = getBaseName(item.name);
    let extension = item.targetFormat;
    // PDF page rendering outputs a ZIP file
    if (item.category === 'PDF' && ['png', 'jpg', 'webp'].includes(item.targetFormat)) {
      extension = 'zip';
    }

    const downloadName = `${baseName}_converted.${extension}`;

    setInterstitial({
      isOpen: true,
      fileName: downloadName,
      onComplete: () => {
        const link = document.createElement('a');
        link.href = item.convertedUrl;
        link.download = downloadName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    });
  };

  // Compile and Download All successful conversions as a unified ZIP
  const downloadAllAsZip = async () => {
    const successfulConversions = files.filter(f => f.status === 'success' && f.convertedBlob);
    if (successfulConversions.length === 0) return;

    const zipName = `pixshift_converted_${Date.now()}.zip`;

    setInterstitial({
      isOpen: true,
      fileName: zipName,
      onComplete: async () => {
        const zip = new JSZip();
        
        successfulConversions.forEach(item => {
          const baseName = getBaseName(item.name);
          let extension = item.targetFormat;
          if (item.category === 'PDF' && ['png', 'jpg', 'webp'].includes(item.targetFormat)) {
            extension = 'zip';
          }
          const nameInZip = `${baseName}_converted.${extension}`;
          zip.file(nameInZip, item.convertedBlob);
        });

        try {
          const zipContentBlob = await zip.generateAsync({ type: 'blob' });
          const zipUrl = URL.createObjectURL(zipContentBlob);

          const link = document.createElement('a');
          link.href = zipUrl;
          link.download = zipName;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);

          setTimeout(() => {
            URL.revokeObjectURL(zipUrl);
          }, 60000);

        } catch (error) {
          console.error("ZIP package compiling failed", error);
          alert("Failed to build ZIP package.");
        }
      }
    });
  };

  const hasSuccessfulFiles = files.some(f => f.status === 'success');
  const allCompleted = files.length > 0 && files.every(f => f.status === 'success' || f.status === 'error');

  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-100 flex flex-col font-sans select-none antialiased">
      
      {/* Banner/Header */}
      <header className="border-b border-slate-800/80 bg-slate-900/30 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-900/20 animate-pulse-glow">
              <FileCode className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-violet-400 via-indigo-200 to-white bg-clip-text text-transparent">
                PixShift Universal
              </span>
              <span className="text-[10px] block text-slate-500 font-semibold uppercase tracking-wider -mt-0.5">
                Local File Converter
              </span>
            </div>
          </div>
          <div className="flex items-center space-x-2 bg-slate-850/80 border border-slate-800 px-3 py-1 rounded-full text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>100% Offline & Private</span>
          </div>
        </div>
      </header>

      {/* Main Workspace Container */}
      <main className="flex-grow max-w-6xl w-full mx-auto px-4 py-8 flex flex-col items-center">
        
        {/* Mock Top Ad Leaderboard */}
        <div className="w-full flex justify-center mb-8">
          <AdPlaceholder type="leaderboard" />
        </div>

        {/* Headline Banner */}
        <div className="text-center max-w-2xl mb-8">
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight mb-3 text-slate-100">
            Convert Images, PDFs, & Text <span className="bg-gradient-to-r from-violet-400 to-indigo-400 bg-clip-text text-transparent">Client-Side</span>
          </h1>
          <p className="text-sm md:text-base text-slate-400 leading-relaxed">
            Convert image formats, render PDFs to images, extract PDF text, and package documents locally. 100% private. Files never leave your browser.
          </p>
        </div>

        {/* Upload Dropzone Container */}
        {files.length === 0 ? (
          <div 
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className="w-full max-w-3xl aspect-[16/9] md:aspect-[21/9] border-2 border-dashed border-slate-700 hover:border-violet-500 hover:bg-violet-950/5 bg-slate-900/40 rounded-2xl flex flex-col items-center justify-center p-8 transition-all duration-300 cursor-pointer group shadow-xl"
          >
            <input 
              type="file" 
              multiple 
              ref={fileInputRef} 
              onChange={(e) => handleFilesAdded(e.target.files)}
              className="hidden" 
              accept=".png,.jpg,.jpeg,.webp,.gif,.bmp,.svg,.pdf,.txt,.md,.docx,.xlsx,.csv,.json,.xml,.yaml,.yml"
            />
            <div className="w-16 h-16 rounded-2xl bg-slate-800/80 group-hover:bg-violet-600/10 flex items-center justify-center mb-4 text-slate-400 group-hover:text-violet-400 transition-all duration-300 shadow-md">
              <Upload className="w-8 h-8 group-hover:scale-110 transition-transform duration-300" />
            </div>
            <h2 className="text-lg font-bold text-slate-200 group-hover:text-slate-100 transition-colors">
              Drag & Drop files here
            </h2>
            <p className="text-xs text-slate-500 mt-2 text-center max-w-md">
              Supports Images (PNG, WEBP, JPG, GIF, BMP, SVG), PDF Documents, Word (.docx), Excel (.xlsx), CSV, Text/Markdown, JSON, XML, and YAML files.
            </p>
            <button className="mt-5 bg-slate-800 border border-slate-700 hover:border-violet-500 hover:bg-violet-600 text-slate-200 hover:text-white text-xs font-semibold px-5 py-2.5 rounded-xl transition-all duration-300 shadow-sm cursor-pointer">
              Select Files
            </button>
          </div>
        ) : (
          /* Workspace (Files Loaded) */
          <div className="w-full max-w-4xl flex flex-col space-y-6">
            
            {/* Global Options Bar */}
            <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 flex flex-col md:flex-row items-center justify-between gap-4 shadow-lg">
              <div className="flex flex-wrap items-center gap-4 w-full md:w-auto">
                <div className="flex items-center space-x-2 text-slate-400">
                  <Settings className="w-4 h-4" />
                  <span className="text-xs font-bold uppercase tracking-wider">Batch Setup</span>
                </div>
                
                {/* Format selector */}
                <div className="flex items-center space-x-2 bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800">
                  <span className="text-xs text-slate-500">Target Type:</span>
                  <select 
                    value={globalFormat}
                    onChange={(e) => applyGlobalFormat(e.target.value)}
                    className="bg-transparent text-xs font-semibold text-violet-400 focus:outline-none cursor-pointer"
                  >
                    <option value="webp" className="bg-slate-900 text-slate-200">WEBP (Image/PDF)</option>
                    <option value="png" className="bg-slate-900 text-slate-200">PNG (Image/PDF)</option>
                    <option value="jpg" className="bg-slate-900 text-slate-200">JPG (Image/PDF)</option>
                    <option value="pdf" className="bg-slate-900 text-slate-200">PDF Document</option>
                    <option value="docx" className="bg-slate-900 text-slate-200">Word Document (.docx)</option>
                    <option value="xlsx" className="bg-slate-900 text-slate-200">Excel Spreadsheet (.xlsx)</option>
                    <option value="pptx" className="bg-slate-900 text-slate-200">PowerPoint (.pptx)</option>
                    <option value="epub" className="bg-slate-900 text-slate-200">EPUB Book (.epub)</option>
                    <option value="txt" className="bg-slate-900 text-slate-200">Plain Text (.txt)</option>
                    <option value="html" className="bg-slate-900 text-slate-200">HTML page</option>
                    <option value="json" className="bg-slate-900 text-slate-200">JSON data</option>
                    <option value="xml" className="bg-slate-900 text-slate-200">XML data</option>
                    <option value="yaml" className="bg-slate-900 text-slate-200">YAML data</option>
                  </select>
                </div>

                {/* Quality slider */}
                {['webp', 'jpg'].includes(globalFormat) && (
                  <div className="flex items-center space-x-3 bg-slate-950 px-4 py-1.5 rounded-xl border border-slate-800 text-xs">
                    <Sliders className="w-3.5 h-3.5 text-slate-500" />
                    <span className="text-slate-400">Quality: <strong className="text-slate-200 font-mono">{globalQuality}%</strong></span>
                    <input 
                      type="range" 
                      min="5" 
                      max="100" 
                      value={globalQuality} 
                      onChange={(e) => applyGlobalQuality(parseInt(e.target.value))}
                      className="w-24 accent-violet-500 h-1 rounded bg-slate-800 cursor-pointer"
                    />
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center space-x-3 w-full md:w-auto justify-end">
                <button
                  onClick={clearAllFiles}
                  className="bg-slate-800 hover:bg-red-950/40 border border-slate-700 hover:border-red-800 text-slate-300 hover:text-red-400 text-xs font-semibold px-4 py-2.5 rounded-xl transition-all cursor-pointer flex items-center space-x-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Clear All</span>
                </button>

                <button
                  onClick={convertAll}
                  disabled={isProcessingAll || files.length === 0}
                  className={`text-xs font-semibold px-5 py-2.5 rounded-xl transition-all flex items-center space-x-1.5 cursor-pointer shadow-md ${
                    isProcessingAll || files.length === 0
                      ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                      : 'bg-violet-600 hover:bg-violet-500 text-white hover:shadow-violet-950/20 hover:shadow-lg'
                  }`}
                >
                  <RefreshCw className={`w-4 h-4 ${isProcessingAll ? 'animate-spin' : ''}`} />
                  <span>
                    {isProcessingAll 
                      ? 'Converting...' 
                      : (allCompleted && files.length > 0) 
                        ? 'Re-convert All' 
                        : 'Convert Queue'}
                  </span>
                </button>
              </div>
            </div>

            {/* List of Files Card */}
            <div className="bg-slate-900/30 border border-slate-800/80 rounded-2xl overflow-hidden shadow-lg">
              <div className="p-4 bg-slate-900/70 border-b border-slate-800 flex justify-between items-center text-xs text-slate-400 font-semibold">
                <span>Queue Items ({files.length})</span>
                <span className="hidden sm:inline">Settings & Progress</span>
              </div>

              <div className="divide-y divide-slate-800 max-h-[450px] overflow-y-auto">
                {files.map((item) => (
                  <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-900/20 transition-colors">
                    
                    {/* File Thumbnail & Name */}
                    <div className="flex items-center space-x-4 min-w-0 flex-1">
                      <div className="relative w-14 h-14 bg-slate-850 rounded-lg overflow-hidden border border-slate-700/60 flex items-center justify-center shrink-0">
                        {item.category === 'IMAGE' ? (
                          <img 
                            src={item.preview} 
                            alt="preview" 
                            className="w-full h-full object-cover"
                          />
                        ) : item.category === 'PDF' ? (
                          <div className="w-full h-full bg-red-950/10 flex flex-col items-center justify-center text-red-400">
                            <span className="font-extrabold text-[10px] tracking-tight border border-red-500/20 px-1 rounded bg-red-950/25">PDF</span>
                          </div>
                        ) : item.category === 'WORD' ? (
                          <div className="w-full h-full bg-blue-950/10 flex flex-col items-center justify-center text-blue-400">
                            <FileText className="w-5 h-5 mb-0.5" />
                            <span className="font-bold text-[8px] tracking-tight uppercase">Word</span>
                          </div>
                        ) : item.category === 'EXCEL' ? (
                          <div className="w-full h-full bg-emerald-950/10 flex flex-col items-center justify-center text-emerald-450">
                            <FileSpreadsheet className="w-5 h-5 mb-0.5" />
                            <span className="font-bold text-[8px] tracking-tight uppercase">Excel</span>
                          </div>
                        ) : item.category === 'DATA' ? (
                          <div className="w-full h-full bg-amber-950/10 flex flex-col items-center justify-center text-amber-400">
                            <FileCode className="w-5 h-5 mb-0.5" />
                            <span className="font-bold text-[8px] tracking-tight uppercase">Data</span>
                          </div>
                        ) : (
                          <div className="w-full h-full bg-slate-950/10 flex flex-col items-center justify-center text-slate-450">
                            <FileText className="w-5 h-5 mb-0.5" />
                            <span className="font-bold text-[8px] tracking-tight uppercase">Text</span>
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 text-left">
                        <p className="text-sm font-semibold text-slate-200 truncate pr-4" title={item.name}>
                          {item.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-1 font-mono flex items-center space-x-2">
                          <span>{formatSize(item.size)}</span>
                          <span className="h-1.5 w-1.5 bg-slate-700 rounded-full"></span>
                          <span className="text-[10px] text-slate-400 font-semibold">{item.category}</span>
                        </p>
                      </div>
                    </div>

                    {/* Controls & Conversion State */}
                    <div className="flex flex-wrap items-center gap-4 sm:justify-end shrink-0">
                      
                      {/* Contextual Target selector */}
                      <div className="flex items-center space-x-1.5 bg-slate-950/80 border border-slate-800 px-2.5 py-1 rounded-lg">
                        {item.category === 'IMAGE' ? (
                          <select
                            value={item.targetFormat}
                            onChange={(e) => changeItemFormat(item.id, e.target.value)}
                            disabled={item.status === 'converting'}
                            className="bg-transparent text-xs font-semibold text-slate-350 focus:outline-none cursor-pointer disabled:opacity-50"
                          >
                            <option value="webp" className="bg-slate-900 text-slate-250">WEBP</option>
                            <option value="png" className="bg-slate-900 text-slate-250">PNG</option>
                            <option value="jpg" className="bg-slate-900 text-slate-250">JPG</option>
                            <option value="pdf" className="bg-slate-900 text-slate-250">PDF Document</option>
                            <option value="docx" className="bg-slate-900 text-slate-250">Word (.docx)</option>
                            <option value="pptx" className="bg-slate-900 text-slate-250">PowerPoint (.pptx)</option>
                          </select>
                        ) : item.category === 'PDF' ? (
                          <select
                            value={item.targetFormat}
                            onChange={(e) => changeItemFormat(item.id, e.target.value)}
                            disabled={item.status === 'converting'}
                            className="bg-transparent text-xs font-semibold text-slate-350 focus:outline-none cursor-pointer disabled:opacity-50"
                          >
                            <option value="png" className="bg-slate-900 text-slate-250">PNG (Pages ZIP)</option>
                            <option value="jpg" className="bg-slate-900 text-slate-250">JPG (Pages ZIP)</option>
                            <option value="webp" className="bg-slate-900 text-slate-250">WEBP (Pages ZIP)</option>
                            <option value="txt" className="bg-slate-900 text-slate-250">Text (.txt)</option>
                            <option value="docx" className="bg-slate-900 text-slate-250">Word (.docx)</option>
                            <option value="pptx" className="bg-slate-900 text-slate-250">PowerPoint (.pptx)</option>
                          </select>
                        ) : item.category === 'WORD' ? (
                          <select
                            value={item.targetFormat}
                            onChange={(e) => changeItemFormat(item.id, e.target.value)}
                            disabled={item.status === 'converting'}
                            className="bg-transparent text-xs font-semibold text-slate-350 focus:outline-none cursor-pointer disabled:opacity-50"
                          >
                            <option value="pdf" className="bg-slate-900 text-slate-250">PDF Document</option>
                            <option value="html" className="bg-slate-900 text-slate-250">HTML page</option>
                            <option value="txt" className="bg-slate-900 text-slate-250">Text (.txt)</option>
                            <option value="pptx" className="bg-slate-900 text-slate-250">PowerPoint (.pptx)</option>
                          </select>
                        ) : item.category === 'EXCEL' ? (
                          <select
                            value={item.targetFormat}
                            onChange={(e) => changeItemFormat(item.id, e.target.value)}
                            disabled={item.status === 'converting'}
                            className="bg-transparent text-xs font-semibold text-slate-350 focus:outline-none cursor-pointer disabled:opacity-50"
                          >
                            <option value="csv" className="bg-slate-900 text-slate-250">CSV Sheet</option>
                            <option value="html" className="bg-slate-900 text-slate-250">HTML Table</option>
                            <option value="json" className="bg-slate-900 text-slate-250">JSON data</option>
                            <option value="xml" className="bg-slate-900 text-slate-250">XML data</option>
                            <option value="yaml" className="bg-slate-900 text-slate-250">YAML data</option>
                            <option value="pdf" className="bg-slate-900 text-slate-250">PDF Sheet</option>
                          </select>
                        ) : item.category === 'DATA' ? (
                          <select
                            value={item.targetFormat}
                            onChange={(e) => changeItemFormat(item.id, e.target.value)}
                            disabled={item.status === 'converting'}
                            className="bg-transparent text-xs font-semibold text-slate-350 focus:outline-none cursor-pointer disabled:opacity-50"
                          >
                            <option value="xlsx" className="bg-slate-900 text-slate-250">Excel (.xlsx)</option>
                            <option value="csv" className="bg-slate-900 text-slate-250">CSV Sheet</option>
                            <option value="json" className="bg-slate-900 text-slate-250">JSON data</option>
                            <option value="xml" className="bg-slate-900 text-slate-250">XML data</option>
                            <option value="yaml" className="bg-slate-900 text-slate-250">YAML data</option>
                          </select>
                        ) : (
                          <select
                            value={item.targetFormat}
                            onChange={(e) => changeItemFormat(item.id, e.target.value)}
                            disabled={item.status === 'converting'}
                            className="bg-transparent text-xs font-semibold text-slate-350 focus:outline-none cursor-pointer disabled:opacity-50"
                          >
                            <option value="pdf" className="bg-slate-900 text-slate-250">PDF Document</option>
                            <option value="docx" className="bg-slate-900 text-slate-250">Word (.docx)</option>
                            <option value="pptx" className="bg-slate-900 text-slate-250">PowerPoint (.pptx)</option>
                            <option value="epub" className="bg-slate-900 text-slate-250">EPUB Book (.epub)</option>
                            <option value="html" className="bg-slate-900 text-slate-250">HTML page</option>
                            <option value="txt" className="bg-slate-900 text-slate-250">Text (.txt)</option>
                            {item.name.toLowerCase().endsWith('.csv') && (
                              <>
                                <option value="xlsx" className="bg-slate-900 text-slate-250">Excel (.xlsx)</option>
                                <option value="json" className="bg-slate-900 text-slate-250">JSON data</option>
                                <option value="xml" className="bg-slate-900 text-slate-250">XML data</option>
                                <option value="yaml" className="bg-slate-900 text-slate-250">YAML data</option>
                              </>
                            )}
                          </select>
                        )}
                      </div>

                      {/* Quality slider */}
                      {['webp', 'jpg'].includes(item.targetFormat) ? (
                        <div className="flex items-center space-x-2 bg-slate-950/80 border border-slate-800 px-2.5 py-1 rounded-lg text-xs">
                          <span className="text-slate-400 font-mono text-[11px]">{item.quality}%</span>
                          <input 
                            type="range" 
                            min="5" 
                            max="100" 
                            value={item.quality} 
                            disabled={item.status === 'converting'}
                            onChange={(e) => changeItemQuality(item.id, parseInt(e.target.value))}
                            className="w-16 accent-violet-500 h-0.5 rounded cursor-pointer disabled:opacity-50"
                          />
                        </div>
                      ) : (
                        <div className="w-[104px] text-center text-[10px] text-slate-500 select-none">
                          {item.targetFormat === 'pdf' ? 'Doc Assembly' : item.targetFormat === 'txt' ? 'Text Extract' : 'HTML Layout'}
                        </div>
                      )}

                      {/* Progress bar */}
                      <div className="w-24 flex flex-col justify-center">
                        {item.status === 'idle' && (
                          <span className="text-slate-500 text-xs text-center border border-slate-800 px-2 py-0.5 rounded-full">
                            Pending
                          </span>
                        )}
                        {item.status === 'converting' && (
                          <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden">
                            <div className="bg-violet-500 h-1.5 rounded-full transition-all duration-300" style={{ width: `${item.progress}%` }}></div>
                          </div>
                        )}
                        {item.status === 'success' && (
                          <div className="flex flex-col items-center">
                            <span className="text-emerald-400 text-xs font-bold flex items-center space-x-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{formatSize(item.convertedSize)}</span>
                            </span>
                          </div>
                        )}
                        {item.status === 'error' && (
                          <span className="text-red-400 text-xs font-semibold flex items-center space-x-1 justify-center" title={item.errorMsg}>
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate max-w-[70px]">Error</span>
                          </span>
                        )}
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center space-x-2">
                        {item.status === 'success' && (
                          <button
                            onClick={() => downloadSingle(item)}
                            className="bg-emerald-600/10 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-500/20 p-2 rounded-xl transition-all cursor-pointer"
                            title="Download File"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        )}

                        <button
                          onClick={() => convertSingle(item.id)}
                          disabled={item.status === 'converting'}
                          className={`p-2 rounded-xl transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                            item.status === 'success' 
                              ? 'bg-slate-800 hover:bg-violet-600/20 text-slate-350 hover:text-violet-400 border border-slate-700 hover:border-violet-500/30' 
                              : 'bg-violet-600 hover:bg-violet-500 text-white shadow-md'
                          }`}
                          title={item.status === 'success' ? "Re-convert File" : "Convert"}
                        >
                          <RefreshCw className={`w-4 h-4 ${item.status === 'converting' ? 'animate-spin' : ''}`} />
                        </button>

                        <button
                          onClick={() => removeFile(item.id)}
                          className="bg-slate-850 hover:bg-red-950/30 text-slate-500 hover:text-red-400 border border-slate-800 hover:border-red-950/50 p-2 rounded-xl transition-all cursor-pointer"
                          title="Remove File"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                    </div>
                  </div>
                ))}
              </div>

              {/* Footer Panel */}
              <div className="p-4 bg-slate-900/40 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center space-x-2 text-xs text-slate-400">
                  <ImageIcon className="w-4 h-4 text-slate-500" />
                  <span>Success: <strong className="text-emerald-400">{files.filter(f => f.status === 'success').length}</strong> / {files.length}</span>
                </div>

                <div className="flex space-x-3">
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 text-xs font-semibold px-4 py-2.5 rounded-xl transition-all cursor-pointer"
                  >
                    Add More Files
                  </button>

                  {files.length > 1 && (
                    <button
                      onClick={downloadAllAsZip}
                      disabled={!hasSuccessfulFiles}
                      className={`text-xs font-semibold px-5 py-2.5 rounded-xl transition-all flex items-center space-x-1.5 cursor-pointer shadow-md ${
                        hasSuccessfulFiles
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-950/20 hover:shadow-lg'
                          : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                      }`}
                    >
                      <FileArchive className="w-4 h-4" />
                      <span>Download All (ZIP)</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Mock Bottom Ad Banner */}
        <div className="w-full flex justify-center mt-12">
          <AdPlaceholder type="leaderboard" />
        </div>

        {/* SEO Educational panel */}
        <SEOContent />

      </main>

      {/* App Footer */}
      <footer className="border-t border-slate-900 bg-slate-950/60 py-6 mt-auto text-center text-xs text-slate-500">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© {new Date().getFullYear()} PixShift Universal. Files are converted locally in memory. Your documents are 100% private.</p>
          <div className="flex space-x-4">
            <span className="hover:text-slate-300 transition-colors">Privacy Policy</span>
            <span className="hover:text-slate-300 transition-colors">Terms of Service</span>
          </div>
        </div>
      </footer>

      {/* Interstitial Monetization Countdown Modal */}
      <InterstitialModal 
        isOpen={interstitial.isOpen}
        fileName={interstitial.fileName}
        onComplete={interstitial.onComplete}
        onClose={() => setInterstitial(prev => ({ ...prev, isOpen: false }))}
      />

    </div>
  );
}
