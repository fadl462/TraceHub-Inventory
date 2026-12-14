import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { Sparkles, ChevronDown, ChevronUp, ImagePlus, X, LoaderCircle, CheckCircle2, ClipboardList, ArrowLeft, FileSpreadsheet, Download, Upload } from 'lucide-react';
import client from '../../api/client';
import { Card, Button, Input, Select } from '../../components/ui';
import { COLOR_NAMES } from '../../utils/colorList';
import GoogleLocationField from '../../components/GoogleLocationField';

const ASSET_CREATE_DRAFT_KEY = 'tracehub:asset-create:draft:v1';

function readAssetCreateDraft() {
  try {
    const raw = window.sessionStorage.getItem(ASSET_CREATE_DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// Normalize phone-photo orientation before upload. createImageBitmap applies
// EXIF orientation in supported browsers; resizing also reduces transfer size
// without sacrificing useful label/receipt detail.
async function prepareImageForAI(file) {
  if (typeof createImageBitmap !== 'function') return file;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const maxDimension = 2200;
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) return file;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '-normalized.jpg', { type: 'image/jpeg', lastModified: file.lastModified });
  } catch {
    // Preserve original bytes if this browser cannot decode/normalize the image.
    return file;
  } finally {
    bitmap?.close?.();
  }
}


const BULK_HEADERS = [
  'name', 'category', 'brand', 'model', 'color', 'serialNumber',
  'manufactureYear', 'purchaseDate', 'purchasePrice', 'condition',
  'currentLocation', 'freeTextLocation', 'supplier', 'warrantyExpiry', 'description',
];
function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i], next = text[i + 1];
    if (char === '"' && quoted && next === '"') { cell += '"'; i += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) { row.push(cell); cell = ''; }
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && next === '\n') i += 1;
      row.push(cell); if (row.some(value => value.trim())) rows.push(row);
      row = []; cell = '';
    } else cell += char;
  }
  row.push(cell); if (row.some(value => value.trim())) rows.push(row);
  if (quoted) throw new Error('The CSV file contains an unfinished quoted field.');
  if (!rows.length) throw new Error('The CSV file is empty.');
  const headers = rows[0].map(value => value.trim().replace(/^\uFEFF/, ''));
  const missing = BULK_HEADERS.filter(header => !headers.includes(header));
  if (missing.length) throw new Error(`This is not the TraceHub template. Missing columns: ${missing.join(', ')}.`);
  return rows.slice(1).map((values, index) => ({
    rowNumber: index + 2,
    data: Object.fromEntries(BULK_HEADERS.map(header => [header, String(values[headers.indexOf(header)] || '').trim()])),
  })).filter(item => Object.values(item.data).some(Boolean));
}
function downloadBulkTemplate() {
  // Generate the template locally; no API request or server round-trip is needed.
  // Keep the object URL alive briefly so Chrome has time to start the download.
  const csv = `\uFEFF${BULK_HEADERS.join(',')}\r\n`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'TraceHub-Asset-Import-Template.csv';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export default function AssetCreate() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [bulkRows, setBulkRows] = useState([]);
  const [bulkFileName, setBulkFileName] = useState('');
  const [bulkImporting, setBulkImporting] = useState(false);
  const [bulkResult, setBulkResult] = useState(null);
  // Restore the active registration method before the first render so a refresh
  // never flashes or falls back to the method-selection screen.
  const [initialDraft] = useState(readAssetCreateDraft);
  const [registrationMode, setRegistrationMode] = useState(() => initialDraft?.registrationMode || null);
  const [showAdvanced, setShowAdvanced] = useState(() => Boolean(initialDraft?.showAdvanced));
  const [imageFiles, setImageFiles] = useState([]);
  const [isDraggingImages, setIsDraggingImages] = useState(false);
  const imageInputRef = useRef(null);
  const [scanningImages, setScanningImages] = useState(false);
  const [scanStage, setScanStage] = useState('');
  const [scanProgress, setScanProgress] = useState(0);
  const [scanFilledCount, setScanFilledCount] = useState(0);
  const [scanNotes, setScanNotes] = useState(() => Array.isArray(initialDraft?.scanNotes) ? initialDraft.scanNotes : []);
  const [scanConfidence, setScanConfidence] = useState(() => initialDraft?.scanConfidence ?? null);
  const [scanPartial, setScanPartial] = useState(() => Boolean(initialDraft?.scanPartial));
  const [scanCurrencyNotice, setScanCurrencyNotice] = useState(() => initialDraft?.scanCurrencyNotice || '');
  const [form, setForm] = useState(() => ({
    name: '', categoryId: '', brand: '', model: '', color: '', serialNumber: '',
    manufactureYear: '', purchaseDate: '', purchasePrice: '', condition: 'good',
    currentLocationId: '', freeTextLocation: '', gpsLat: '', gpsLng: '', description: '', supplier: '',
    // Intelligence Engine inputs - all optional, drive the health/failure/disposal scores
    depreciationMethod: 'straight_line', warrantyExpiry: '', currentMarketValue: '', currentReplacementCost: '',
    unitsProductionCapacity: '', customDepreciationFormula: '',
    hoursUsed: '', maintenanceCount: '', repairCount: '', failureCount: '', inspectionScore: '',
    lastMaintenanceDate: '', maintenanceIntervalDaysOverride: '',
    maintenanceCostTotal: '', repairCostTotal: '',
    usageIntensity: 'normal', assetReliability: '', maintenanceCompliance: '', criticalityScore: '',
    corrosionRisk: 'low', dustExposure: 'low', resaleDemand: 'moderate',
    ...(initialDraft?.form && typeof initialDraft.form === 'object' ? initialDraft.form : {}),
  }));

  // Keep the current method and form values in this tab's session. This restores
  // the same registration screen and entered details after a browser refresh.
  useEffect(() => {
    try {
      if (!registrationMode) {
        window.sessionStorage.removeItem(ASSET_CREATE_DRAFT_KEY);
        return;
      }
      window.sessionStorage.setItem(ASSET_CREATE_DRAFT_KEY, JSON.stringify({
        registrationMode, form, showAdvanced, scanNotes, scanConfidence, scanPartial, scanCurrencyNotice,
        savedAt: Date.now(),
      }));
    } catch {
      // Storage may be unavailable or full; registration must remain usable.
    }
  }, [registrationMode, form, showAdvanced, scanNotes, scanConfidence, scanPartial, scanCurrencyNotice]);

  const onBulkFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) {
      toast.error('Please upload the TraceHub CSV template. Open it in Excel and save it as CSV before uploading.');
      return;
    }
    try {
      const parsed = parseCsv(await file.text());
      if (!parsed.length) throw new Error('No asset rows were found. Complete at least one row in the template.');
      if (parsed.length > 100) throw new Error('This upload contains more than 100 asset rows. Split it into smaller files.');
      setBulkRows(parsed);
      setBulkFileName(file.name);
      setBulkResult(null);
      toast.success(`${parsed.length} asset row${parsed.length === 1 ? '' : 's'} ready for validation.`);
    } catch (error) {
      setBulkRows([]); setBulkFileName(''); setBulkResult(null);
      toast.error(error.message || 'The CSV file could not be read.');
    }
  };

  const runBulkImport = async () => {
    if (!bulkRows.length || bulkImporting) return;
    setBulkImporting(true); setBulkResult(null);
    try {
      const { data } = await client.post('/assets/bulk', { rows: bulkRows }, { timeout: 120000 });
      setBulkResult(data);
      if (data.imported > 0) toast.success(`${data.imported} asset${data.imported === 1 ? '' : 's'} imported successfully.`);
      if (data.rejected > 0) toast.error(`${data.rejected} row${data.rejected === 1 ? '' : 's'} need correction. See the import report.`);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Bulk import could not be completed.');
    } finally { setBulkImporting(false); }
  };

  useEffect(() => {
    client.get('/categories').then(({ data }) => setCategories(data.categories));
    client.get('/locations').then(({ data }) => setLocations(data.locations));
  }, []);

  useEffect(() => () => imageFiles.forEach((item) => URL.revokeObjectURL(item.preview)), [imageFiles]);

  const addImageFiles = (fileList) => {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;

    const combined = [...imageFiles.map((item) => item.file), ...incoming];
    if (combined.length > 5) {
      toast.error('You can scan up to 5 images at a time.');
      return;
    }
    if (incoming.some((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) {
      toast.error('Use JPG, PNG or WebP images.');
      return;
    }
    if (incoming.some((file) => file.size > 4 * 1024 * 1024) || combined.reduce((sum, file) => sum + file.size, 0) > 15 * 1024 * 1024) {
      toast.error('Each image must be 4 MB or smaller and all images together must not exceed 15 MB.');
      return;
    }
    setImageFiles((current) => [...current, ...incoming.map((file) => ({ file, preview: URL.createObjectURL(file) }))]);
    setScanNotes([]);
    setScanConfidence(null);
    setScanPartial(false);
    setScanFilledCount(0);
    setScanProgress(0);
    setScanCurrencyNotice('');
  };

  const onImageSelection = (event) => {
    addImageFiles(event.target.files);
    // Clear the input so the same image can be selected again after removal.
    event.target.value = '';
  };

  const onImageDrop = (event) => {
    event.preventDefault();
    setIsDraggingImages(false);
    addImageFiles(event.dataTransfer?.files);
  };

  const removeImage = (index) => {
    setImageFiles((current) => current.filter((_, i) => i !== index));
    setScanNotes([]);
    setScanConfidence(null);
    setScanPartial(false);
    setScanProgress(0);
  };

  const scanAssetImages = async () => {
    if (!imageFiles.length || scanningImages) return;
    const totalImages = imageFiles.length;
    setScanningImages(true);
    setScanProgress(2);
    setScanStage('Preparing your images for analysis…');
    setScanConfidence(null);
    setScanFilledCount(0);
    try {
      const preparedFiles = await Promise.all(imageFiles.map(({ file }) => prepareImageForAI(file)));
      setScanProgress(5);
      setScanStage('Images prepared. Starting individual image analysis…');

      const fieldKeys = [
        'name', 'categoryName', 'brand', 'model', 'color', 'serialNumber',
        'manufactureYear', 'purchaseDate', 'purchasePrice', 'purchasePriceCurrency',
        'condition', 'supplier', 'warrantyExpiry', 'description', 'purchasePriceOriginal',
      ];
      const merged = { notes: [], confidence: null };
      const fieldSource = new Map();
      const assessments = [];
      const errors = [];
      let completed = 0;

      // One request per image gives the interface truthful, image-by-image
      // progress instead of an indeterminate animation while the Worker runs.
      for (let index = 0; index < preparedFiles.length; index += 1) {
        const payload = new FormData();
        payload.append('images', preparedFiles[index]);
        setScanStage(`Analysing image ${index + 1} of ${totalImages}…`);
        try {
          const { data } = await client.post('/assets/extract', payload, { timeout: 90000 });
          const extracted = data.extracted || {};
          assessments[index] = extracted.imageAssessment || '';
          for (const key of fieldKeys) {
            const value = extracted[key];
            if (value === undefined || value === null || value === '') continue;
            if (key === 'brand' && String(value).trim().toLowerCase() === 'white label') continue;
            if (merged[key] === undefined || merged[key] === null || merged[key] === '') {
              merged[key] = value;
              fieldSource.set(key, index + 1);
            } else if (String(merged[key]).trim().toLowerCase() !== String(value).trim().toLowerCase()) {
              // Prefer a product name supported by an actual product/packaging
              // image over a name inferred from a receipt or incidental label.
              if (key === 'name') {
                const priorAssessment = assessments[fieldSource.get(key) - 1] || '';
                const currentAssessment = extracted.imageAssessment || '';
                const priority = value => value === 'physical_asset' ? 3 : value === 'packaging' ? 2 : value === 'label' ? 1 : 0;
                if (priority(currentAssessment) > priority(priorAssessment)) {
                  merged[key] = value;
                  fieldSource.set(key, index + 1);
                }
              }
              merged.notes.push(`Images ${fieldSource.get(key)} and ${index + 1} suggest different ${key === 'name' ? 'product names' : key} values. Please verify the final choice.`);
            }
          }
          if (Array.isArray(extracted.notes)) merged.notes.push(...extracted.notes);
          if (Number.isFinite(Number(extracted.confidence))) {
            merged.confidence = merged.confidence == null
              ? Number(extracted.confidence)
              : Math.min(merged.confidence, Number(extracted.confidence));
          }
        } catch (error) {
          errors.push(error.response?.data?.error || error.message || `Image ${index + 1} could not be analysed.`);
        } finally {
          completed += 1;
          const progress = 5 + Math.round((completed / totalImages) * 85);
          setScanProgress(progress);
        }
      }

      if (!fieldKeys.some((key) => merged[key] !== undefined && merged[key] !== null && merged[key] !== '')) {
        throw new Error(errors[0] || 'TraceHub could not extract usable asset details. Your images remain selected so you can retry.');
      }

      // A clearly identified manufacturer from any image wins; otherwise the
      // product is consistently classified as White Label.
      merged.brand = merged.brand || 'White Label';
      merged.imageAssessment = assessments.includes('physical_asset') || assessments.includes('packaging')
        ? 'physical_asset'
        : assessments[0] || 'mixed';
      merged.notes = [...new Set(merged.notes)];
      if (errors.length) merged.notes.push(`${errors.length} of ${totalImages} image(s) could not be fully analysed. Other readable images were still used.`);
      setScanStage('Reconciling product details and preparing the registration form…');
      setScanProgress(95);

      const matchedCategory = merged.categoryName
        ? categories.find((category) => category.name.toLowerCase() === String(merged.categoryName).toLowerCase())
        : null;
      const updates = {};
      fieldKeys.forEach((key) => {
        const formKey = key === 'categoryName' ? 'categoryId' : key;
        if (key === 'categoryName') {
          if (matchedCategory) updates.categoryId = matchedCategory.id;
        } else if (!['purchasePriceOriginal', 'purchasePriceCurrency'].includes(key) && merged[key] !== undefined && merged[key] !== null && merged[key] !== '') {
          updates[formKey] = merged[key];
        }
      });
      if (String(merged.purchasePriceCurrency || '').toUpperCase() !== 'USD') delete updates.purchasePrice;
      const filledCount = Object.values(updates).filter((value) => value !== undefined && value !== null && value !== '').length;
      setForm((current) => {
        const next = { ...current };
        Object.entries(updates).forEach(([key, value]) => { next[key] = String(value); });
        return next;
      });
      setScanFilledCount(filledCount);
      const notes = Array.isArray(merged.notes) ? merged.notes : [];
      if (merged.categoryName && !matchedCategory) notes.push(`Detected category “${merged.categoryName}”, but it is not in your category list. Please select one manually.`);
      setScanNotes([...new Set(notes)]);
      const confidenceValue = Number(merged.confidence);
      setScanConfidence(Number.isFinite(confidenceValue) ? Math.max(0, Math.min(95, Math.round(confidenceValue))) : 0);
      setScanPartial(errors.length > 0 || totalImages > 1 || filledCount < 8);
      setScanCurrencyNotice(merged.purchasePriceCurrency && String(merged.purchasePriceCurrency).toUpperCase() !== 'USD'
        ? `The receipt shows ${merged.purchasePriceCurrency} ${merged.purchasePriceOriginal ?? merged.purchasePrice ?? ''}. The purchase price was left blank because this workspace records values in USD. Convert it to USD before entering it.`
        : '');
      setScanProgress(100);
      setScanStage('Analysis complete. Review the suggested details before registering.');
      setImageFiles([]);
      if (imageInputRef.current) imageInputRef.current.value = '';
      toast.success(`${filledCount} field${filledCount === 1 ? '' : 's'} prepared from ${totalImages} image${totalImages === 1 ? '' : 's'}. Temporary images cleared. Please verify every suggested detail before saving.`);
    } catch (error) {
      toast.error(error.message || error.response?.data?.error || 'Automatic scanning could not complete. Your images remain selected so you can retry or enter details manually.', { duration: 7000 });
      setScanStage('');
    } finally {
      setScanningImages(false);
    }
  };
  const getHierarchyLabel = (item, all) => { const names = [item.name]; let parent = all.find((x) => x.id === item.parentId); let guard = 0; while (parent && guard++ < 10) { names.unshift(parent.name); parent = all.find((x) => x.id === parent.parentId); } return names.join(' / '); };
  const selectedCategory = categories.find((c) => c.id === form.categoryId);
  const profile = selectedCategory?.DepreciationProfile;

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...form };
      Object.keys(payload).forEach((k) => { if (payload[k] === '') delete payload[k]; });
      const { data } = await client.post('/assets', payload);
      toast.success(`${t('assetCreate.assetRegisteredSuccess')} ${data.asset?.assetTag ? `(${data.asset.assetTag})` : ''}`.trim());
      // Reset only after the API confirms persistence. Failed requests retain
      // the user's draft so they can correct the issue without re-entering data.
      try { window.sessionStorage.removeItem(ASSET_CREATE_DRAFT_KEY); } catch { /* ignore storage errors */ }
      setForm({
        name: '', categoryId: '', brand: '', model: '', color: '', serialNumber: '',
        manufactureYear: '', purchaseDate: '', purchasePrice: '', condition: 'good',
        currentLocationId: '', freeTextLocation: '', gpsLat: '', gpsLng: '', description: '', supplier: '',
        depreciationMethod: 'straight_line', warrantyExpiry: '', currentMarketValue: '', currentReplacementCost: '',
        unitsProductionCapacity: '', customDepreciationFormula: '', hoursUsed: '', maintenanceCount: '',
        repairCount: '', failureCount: '', inspectionScore: '', lastMaintenanceDate: '',
        maintenanceIntervalDaysOverride: '', maintenanceCostTotal: '', repairCostTotal: '',
        usageIntensity: 'normal', assetReliability: '', maintenanceCompliance: '', criticalityScore: '',
        corrosionRisk: 'low', dustExposure: 'low', resaleDemand: 'moderate',
      });
      setImageFiles([]);
      if (imageInputRef.current) imageInputRef.current.value = '';
      setScanNotes([]); setScanConfidence(null); setScanPartial(false);
      setScanCurrencyNotice(''); setScanFilledCount(0); setScanProgress(0); setScanStage('');
      setShowAdvanced(false);
      // Stay on the registration screen, ready for the next asset.
    } catch (err) {
      const serverMessage = err.response?.data?.error;
      const requestCode = err.response?.data?.code;
      const requestId = err.response?.data?.requestId;
      const message = serverMessage || err.message || t('assetCreate.failedToRegister');
      const diagnostic = [requestCode, requestId].filter(Boolean).join(' / ');
      toast.error(diagnostic ? `${message} (${diagnostic})` : message, { duration: 10000 });
    } finally {
      setLoading(false);
    }
  };

  if (!registrationMode) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl font-bold text-ink">{t('assetCreate.title')}</h1>
          <p className="text-sm text-ink/60 mt-0.5">Choose how you want to register your asset.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <button
            type="button"
            onClick={() => setRegistrationMode('ai')}
            className="group flex min-h-52 flex-col items-start rounded-2xl border-2 border-primary-200 bg-white p-5 text-left transition hover:border-secondary hover:bg-primary-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2"
          >
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-accent/10 text-accent-dark"><Sparkles size={22} /></span>
            <span className="text-base font-semibold text-ink">AI-assisted registration</span>
            <span className="mt-2 text-sm leading-6 text-ink/60">Upload asset photographs, nameplates, serial labels and purchase receipts. TraceHub will extract the details and prepare the asset record for your review.</span>
            <span className="mt-auto pt-4"><span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">Recommended</span></span>
          </button>

          <button
            type="button"
            onClick={() => setRegistrationMode('manual')}
            className="group flex min-h-52 flex-col items-start rounded-2xl border border-primary-100 bg-white p-5 text-left transition hover:border-secondary hover:bg-primary-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2"
          >
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-ink"><ClipboardList size={22} /></span>
            <span className="text-base font-semibold text-ink">Manual registration</span>
            <span className="mt-2 text-sm leading-6 text-ink/60">Complete the existing asset registration form yourself, entering the asset details directly.</span>
            <span className="mt-auto pt-4"><span className="inline-flex rounded-full bg-primary-100 px-2.5 py-1 text-xs font-medium text-ink/70">Existing method</span></span>
          </button>

          <button
            type="button"
            onClick={() => setRegistrationMode('bulk')}
            className="group flex min-h-52 flex-col items-start rounded-2xl border border-primary-100 bg-white p-5 text-left transition hover:border-secondary hover:bg-primary-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2"
          >
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-secondary"><FileSpreadsheet size={22} /></span>
            <span className="text-base font-semibold text-ink">Bulk asset registration</span>
            <span className="mt-2 text-sm leading-6 text-ink/60">Download the official TraceHub template, complete it in Excel and upload it to register multiple assets together.</span>
            <span className="mt-auto pt-4"><span className="inline-flex rounded-full bg-primary-100 px-2.5 py-1 text-xs font-medium text-ink/70">Up to 100 rows per upload</span></span>
          </button>
        </div>
      </div>
    );
  }

  if (registrationMode === 'bulk') {
    return (
      <div className="max-w-4xl mx-auto space-y-5">
        <button type="button" onClick={() => setRegistrationMode(null)} className="inline-flex items-center gap-2 text-sm font-medium text-secondary hover:underline"><ArrowLeft size={16} /> Change registration method</button>
        <div>
          <h1 className="text-xl font-bold text-ink">Bulk asset registration</h1>
          <p className="mt-1 text-sm text-ink/60">Use the official template so TraceHub can read and validate your asset records consistently.</p>
        </div>
        <Card className="space-y-4 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 className="font-semibold text-ink">1. Download the TraceHub template</h2><p className="text-sm text-ink/60">The CSV template opens in Microsoft Excel and other spreadsheet applications.</p></div>
            <Button variant="outline" onClick={downloadBulkTemplate}><Download size={16} /> Download template</Button>
          </div>
          <div className="rounded-lg bg-primary-50 p-4 text-sm text-ink/70 space-y-1">
            <p className="font-semibold text-ink">Important completion rules</p>
            <p>• Asset name is required for every row.</p>
            <p>• Category and current location must exactly match existing names in your TraceHub workspace. Leave blank if not applicable.</p>
            <p>• Purchase price must be a number in USD. Dates must use YYYY-MM-DD.</p>
            <p>• Serial numbers must be unique within this upload and your organisation.</p>
            <p>• Maximum 100 asset rows per upload. Your subscription's asset limit still applies.</p>
            <p>• Do not rename or remove the template column headings.</p>
          </div>
        </Card>
        <Card className="space-y-4 p-5">
          <div><h2 className="font-semibold text-ink">2. Upload your completed template</h2><p className="text-sm text-ink/60">Upload the completed CSV file. You can open the downloaded template in Excel, fill it in, then save it as CSV.</p></div>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-primary-200 bg-primary-50/40 p-8 text-center hover:border-secondary">
            <Upload size={25} className="mb-2 text-secondary"/>
            <span className="font-medium text-ink">Choose completed CSV file</span>
            <span className="mt-1 text-xs text-ink/50">CSV only · Maximum 100 asset rows</span>
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={onBulkFile}/>
          </label>
          {bulkFileName && <p className="text-sm text-ink/70"><FileSpreadsheet size={15} className="mr-2 inline"/> {bulkFileName} · {bulkRows.length} rows</p>}
          {bulkRows.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-semibold text-ink">3. Review before importing</h3>
              <div className="overflow-x-auto rounded-lg border border-primary-100">
                <table className="w-full text-xs">
                  <thead className="bg-primary-50 text-left"><tr><th className="p-2">CSV row</th><th className="p-2">Asset name</th><th className="p-2">Category</th><th className="p-2">Serial number</th><th className="p-2">Purchase price</th></tr></thead>
                  <tbody>{bulkRows.slice(0, 10).map(item => <tr key={item.rowNumber} className="border-t border-primary-50"><td className="p-2">{item.rowNumber}</td><td className="p-2">{item.data.name || <span className="text-red-600">Missing</span>}</td><td className="p-2">{item.data.category || '—'}</td><td className="p-2">{item.data.serialNumber || '—'}</td><td className="p-2">{item.data.purchasePrice || '—'}</td></tr>)}</tbody>
                </table>
              </div>
              {bulkRows.length > 10 && <p className="text-xs text-ink/50">Showing first 10 of {bulkRows.length} rows. All rows will be validated during import.</p>}
              <Button onClick={runBulkImport} disabled={bulkImporting}>{bulkImporting ? 'Importing assets…' : `Validate and import ${bulkRows.length} assets`}</Button>
            </div>
          )}
          {bulkResult && (
            <div className="space-y-3 rounded-lg border border-primary-100 p-4">
              <h3 className="font-semibold text-ink">Import report</h3>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded bg-primary-50 p-3"><strong className="block text-lg">{bulkResult.total}</strong><span className="text-xs text-ink/60">Submitted</span></div>
                <div className="rounded bg-emerald-50 p-3"><strong className="block text-lg text-emerald-700">{bulkResult.imported}</strong><span className="text-xs text-ink/60">Imported</span></div>
                <div className="rounded bg-red-50 p-3"><strong className="block text-lg text-red-700">{bulkResult.rejected}</strong><span className="text-xs text-ink/60">Rejected</span></div>
              </div>
              {bulkResult.results?.filter(item => item.status === 'rejected').map(item => <p key={item.row} className="text-sm text-red-700">Row {item.row}: {item.error}</p>)}
              <Button variant="outline" onClick={() => navigate('/assets')}>View assets</Button>
            </div>
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <button type="button" onClick={() => setRegistrationMode(null)} className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-link hover:text-secondary">
          <ArrowLeft size={16} /> Change registration method
        </button>
        <h1 className="text-xl font-bold text-ink">{t('assetCreate.title')}</h1>
        <p className="text-sm text-ink/60 mt-0.5">{registrationMode === 'ai' ? 'Upload images to prepare the asset details, then review and complete the record.' : 'Enter the asset details below to register it.'}</p>
      </div>

      {registrationMode === 'ai' && <Card className="p-5 space-y-4 border border-primary-100">
        <div
          role="button"
          tabIndex={0}
          aria-label="Choose or drop asset and receipt images"
          onClick={() => imageInputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              imageInputRef.current?.click();
            }
          }}
          onDragEnter={(event) => {
            event.preventDefault();
            setIsDraggingImages(true);
          }}
          onDragOver={(event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = 'copy';
            setIsDraggingImages(true);
          }}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setIsDraggingImages(false);
          }}
          onDrop={onImageDrop}
          className={`flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 ${
            isDraggingImages
              ? 'border-secondary bg-primary-100'
              : 'border-primary-200 bg-primary-50/40 hover:border-secondary hover:bg-primary-50'
          }`}
        >
          <ImagePlus size={24} className="mb-2 text-link" />
          <span className="text-sm font-semibold text-ink">
            {isDraggingImages ? 'Drop your images here' : 'Click to choose images or drag and drop them here'}
          </span>
          <span className="mt-1 text-xs text-ink/50">Asset photos, nameplates, serial labels and purchase receipts</span>
          <span className="mt-1 text-xs text-ink/50">JPG, PNG or WebP · Up to 5 images · 4 MB each</span>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            onClick={(event) => event.stopPropagation()}
            onChange={onImageSelection}
          />
        </div>
        {imageFiles.length > 0 && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {imageFiles.map((item, index) => (
                <div key={`${item.file.name}-${index}`} className="relative overflow-hidden rounded-lg border border-primary-100 bg-white">
                  <img src={item.preview} alt={`Selected asset image ${index + 1}`} className="h-24 w-full object-cover" />
                  <button type="button" onClick={() => removeImage(index)} aria-label={`Remove ${item.file.name}`} className="absolute right-1 top-1 rounded-full bg-white/95 p-1 text-ink shadow"><X size={14} /></button>
                  <p className="truncate px-2 py-1.5 text-[11px] text-ink/60">{item.file.name}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-ink/50">Include a clear photo of the receipt total or amount paid.</p>
              <Button type="button" onClick={scanAssetImages} disabled={scanningImages}>
                {scanningImages ? <><LoaderCircle size={15} className="mr-2 animate-spin" />Scanning images…</> : <><Sparkles size={15} className="mr-2" />Scan and fill fields</>}
              </Button>
            </div>
          </div>
        )}
        {scanningImages && (
          <div role="status" aria-live="polite" className="overflow-hidden rounded-xl border border-primary-200 bg-primary-50/70 p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-link shadow-sm"><LoaderCircle size={21} className="animate-spin" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">TraceHub AI is analysing your images</p>
                <p className="mt-1 text-xs text-ink/65">{scanStage || 'Please keep this page open while the scan is running.'}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs font-semibold text-ink"><span>Processing progress</span><span>{scanProgress}%</span></div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-primary-100" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={scanProgress} aria-label="Image analysis progress"><div className="h-full rounded-full bg-secondary transition-all duration-300 ease-out" style={{ width: `${scanProgress}%` }} /></div>
            <p className="mt-2 text-[11px] text-ink/50">Progress advances as each image finishes analysis. Final reconciliation follows image processing.</p>
          </div>
        )}
        {scanConfidence !== null && (
          <div role="status" className={`flex items-start gap-2 rounded-lg px-3 py-3 text-sm ${scanPartial ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>
            <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
            <div><p className="font-semibold">AI scan finished — {scanFilledCount} field{scanFilledCount === 1 ? '' : 's'} populated.</p><p className="mt-0.5 text-xs">Please verify every suggested value, especially the serial number, purchase date and receipt amount, and complete any blank fields before registering.</p>{scanConfidence > 0 && <p className="mt-1 text-xs">Estimated extraction confidence: {Math.min(95, Math.round(scanConfidence))}% · Treat this as guidance, not verification.</p>}</div>
          </div>
        )}
        {scanCurrencyNotice && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{scanCurrencyNotice}</p>}
        {scanNotes.length > 0 && <ul className="list-disc space-y-1 pl-5 text-xs text-ink/65">{scanNotes.map((note, index) => <li key={index}>{note}</li>)}</ul>}
      </Card>}

      <form onSubmit={onSubmit}>
        <Card className="p-6 space-y-5">
          <Input label={t('assetCreate.nameLabel')} required placeholder={t('assetCreate.namePlaceholder')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />

          <div className="grid sm:grid-cols-2 gap-4">
            <Select label={t('assetCreate.categoryLabel')} value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
              <option value="">{t('assetCreate.selectCategory')}</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{getHierarchyLabel(c, categories)}</option>)}
            </Select>
            <Select label={t('assetCreate.conditionLabel')} value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })}>
              <option value="new">{t('assetCreate.conditionNew')}</option>
              <option value="good">{t('assetCreate.conditionGood')}</option>
              <option value="fair">{t('assetCreate.conditionFair')}</option>
              <option value="poor">{t('assetCreate.conditionPoor')}</option>
              <option value="damaged">{t('assetCreate.conditionDamaged')}</option>
            </Select>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <Input label={t('assetCreate.brandLabel')} value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
            <Input label={t('assetCreate.modelLabel')} value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
            <Input
              label={t('assetCreate.colorLabel')} value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })}
              list="th-color-list" placeholder={t('assetCreate.colorPlaceholder')} autoComplete="off"
            />
            <datalist id="th-color-list">
              {COLOR_NAMES.map((c) => <option key={c} value={c} />)}
            </datalist>
          </div>

          <Input label={t('assetCreate.serialNumberLabel')} value={form.serialNumber} onChange={(e) => setForm({ ...form, serialNumber: e.target.value })} />

          <div className="grid sm:grid-cols-3 gap-4">
            <Input label={t('assetCreate.manufactureYearLabel')} type="number" placeholder="2023" value={form.manufactureYear} onChange={(e) => setForm({ ...form, manufactureYear: e.target.value })} />
            <Input label={t('assetCreate.purchaseDateLabel')} type="date" value={form.purchaseDate} onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })} />
            <Input label={t('assetCreate.purchasePriceLabel')} type="number" step="0.01" placeholder="500" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} />
          </div>

          <p className="text-xs text-ink/50 -mt-2">All asset values are recorded and reported in USD ($).</p>

          <Input label="Supplier / Vendor" value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} />

          {profile && form.purchasePrice && (
            <div className="rounded-lg bg-accent/10 border border-accent/30 p-4 flex gap-3">
              <Sparkles size={18} className="text-accent-dark shrink-0 mt-0.5" />
              <div className="text-sm text-ink/80">
                <p className="font-medium text-ink">AI depreciation preview ({selectedCategory.name})</p>
                <p className="mt-1">
                  Useful life: <strong>{profile.usefulLifeYears} years</strong> · Scrap value: <strong>~{profile.scrapValuePercent}%</strong> of purchase price
                  ({(form.purchasePrice * profile.scrapValuePercent / 100).toFixed(2)}) once registered, TraceHub will calculate the current value and suggested disposal date automatically.
                </p>
              </div>
            </div>
          )}

          <div className="space-y-3 rounded-xl border border-primary-100 bg-primary-50/30 p-4">
            <div>
              <h3 className="text-sm font-semibold text-ink">Where is this asset currently located?</h3>
              <p className="mt-0.5 text-xs text-ink/55">Search for a company, branch, landmark or street address. TraceHub will save the selected place and its GPS coordinates with this asset.</p>
            </div>
            <GoogleLocationField
              value={form.freeTextLocation}
              latitude={form.gpsLat}
              longitude={form.gpsLng}
              onChange={(place) => setForm((current) => ({
                ...current,
                freeTextLocation: place.address,
                gpsLat: place.latitude === '' || place.latitude == null ? '' : String(place.latitude),
                gpsLng: place.longitude === '' || place.longitude == null ? '' : String(place.longitude),
              }))}
            />
            <details className="pt-1">
              <summary className="cursor-pointer text-xs font-semibold text-link">Link to a managed checkpoint (optional)</summary>
              <div className="mt-3">
                <Select label="Managed checkpoint" value={form.currentLocationId} onChange={(e) => setForm({ ...form, currentLocationId: e.target.value })}>
                  <option value="">No managed checkpoint</option>
                  {locations.map((l) => <option key={l.id} value={l.id}>{getHierarchyLabel(l, locations)}</option>)}
                </Select>
                <p className="mt-1.5 text-xs text-ink/50">Use this only when the asset belongs to a registered warehouse, branch or operational checkpoint.</p>
              </div>
            </details>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink/80">Description</span>
            <textarea
              rows={3}
              className="w-full rounded-lg border border-primary-100 px-3.5 py-2.5 text-sm focus-ring focus:border-secondary"
              value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </label>

          <div className="border border-primary-100 rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-ink bg-primary-50/50 hover:bg-primary-50"
            >
              <span className="flex items-center gap-2"><Sparkles size={15} className="text-link" /> Asset Intelligence Engine data (optional)</span>
              {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {showAdvanced && (
              <div className="p-4 space-y-5">
                <p className="text-xs text-ink/50 -mt-1">
                  None of this is required to register the asset. The more you fill in, the more
                  accurate the health, failure-risk, and disposal recommendations will be — and the
                  higher the AI confidence score. This covers the fields with the most direct impact
                  on those scores, not every field the engine can use.
                </p>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink/40 mb-2">Depreciation</p>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <Select label={t('assetCreate.depreciationMethodLabel')} value={form.depreciationMethod} onChange={(e) => setForm({ ...form, depreciationMethod: e.target.value })}>
                      <option value="straight_line">{t('assetCreate.methodStraightLine')}</option>
                      <option value="reducing_balance">{t('assetCreate.methodReducingBalance')}</option>
                      <option value="double_declining_balance">{t('assetCreate.methodDoubleDecliningBalance')}</option>
                      <option value="sum_of_years_digits">{t('assetCreate.methodSumOfYearsDigits')}</option>
                      <option value="units_of_production">{t('assetCreate.methodUnitsOfProduction')}</option>
                      <option value="machine_hours">{t('assetCreate.methodMachineHours')}</option>
                      <option value="mileage_based">{t('assetCreate.methodMileageBased')}</option>
                      <option value="ai_adaptive">{t('assetCreate.methodAiAdaptive')}</option>
                      <option value="custom_formula">{t('assetCreate.methodCustomFormula')}</option>
                    </Select>
                    <Input label={t('assetCreate.warrantyExpiryLabel')} type="date" value={form.warrantyExpiry} onChange={(e) => setForm({ ...form, warrantyExpiry: e.target.value })} />
                  </div>
                  {['units_of_production', 'machine_hours', 'mileage_based'].includes(form.depreciationMethod) && (
                    <div className="mt-4">
                      <Input
                        label={t('assetCreate.totalExpectedCapacityLabel')}
                        type="number" value={form.unitsProductionCapacity}
                        onChange={(e) => setForm({ ...form, unitsProductionCapacity: e.target.value })}
                      />
                    </div>
                  )}
                  {form.depreciationMethod === 'custom_formula' && (
                    <div className="mt-4">
                      <label className="block">
                        <span className="mb-1.5 block text-sm font-medium text-ink/80">Custom formula</span>
                        <input
                          type="text" placeholder={t('assetCreate.customFormulaPlaceholder')}
                          className="w-full rounded-lg border border-primary-100 px-3.5 py-2.5 text-sm font-mono focus-ring focus:border-secondary"
                          value={form.customDepreciationFormula}
                          onChange={(e) => setForm({ ...form, customDepreciationFormula: e.target.value })}
                        />
                      </label>
                      <p className="text-xs text-ink/50 mt-1.5">
                        Basic arithmetic only (+ - * / ^ and parentheses) - no functions. Available variables:{' '}
                        <code className="text-[11px]">cost, residual, lifeYears, age, hoursUsed, mileage, operatingCycles, repairCount, maintenanceCount, maintenanceCostTotal, repairCostTotal</code>.
                        An invalid formula safely falls back to straight-line rather than breaking the asset.
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink/40 mb-2">Operational history</p>
                  <div className="grid sm:grid-cols-3 gap-4">
                    <Input label={t('assetCreate.hoursUsedLabel')} type="number" value={form.hoursUsed} onChange={(e) => setForm({ ...form, hoursUsed: e.target.value })} />
                    <Input label={t('assetCreate.maintenanceCountLabel')} type="number" value={form.maintenanceCount} onChange={(e) => setForm({ ...form, maintenanceCount: e.target.value })} />
                    <Input label={t('assetCreate.repairCountLabel')} type="number" value={form.repairCount} onChange={(e) => setForm({ ...form, repairCount: e.target.value })} />
                    <Input label={t('assetCreate.failureCountLabel')} type="number" value={form.failureCount} onChange={(e) => setForm({ ...form, failureCount: e.target.value })} />
                    <Input label={t('assetCreate.latestInspectionScoreLabel')} type="number" min="0" max="100" value={form.inspectionScore} onChange={(e) => setForm({ ...form, inspectionScore: e.target.value })} />
                    <Select label={t('assetCreate.usageIntensityLabel')} value={form.usageIntensity} onChange={(e) => setForm({ ...form, usageIntensity: e.target.value })}>
                      <option value="light">{t('assetCreate.intensityLight')}</option>
                      <option value="normal">{t('assetCreate.intensityNormal')}</option>
                      <option value="heavy">{t('assetCreate.intensityHeavy')}</option>
                      <option value="extreme">{t('assetCreate.intensityExtreme')}</option>
                    </Select>
                    <Input label={t('assetCreate.lastMaintenanceDateLabel')} type="date" value={form.lastMaintenanceDate} onChange={(e) => setForm({ ...form, lastMaintenanceDate: e.target.value })} />
                    <Input
                      label={t('assetCreate.serviceIntervalOverrideLabel')} type="number" placeholder={t('assetCreate.serviceIntervalPlaceholder')}
                      value={form.maintenanceIntervalDaysOverride} onChange={(e) => setForm({ ...form, maintenanceIntervalDaysOverride: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink/40 mb-2">Financial (beyond purchase price)</p>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <Input label={t('assetCreate.totalMaintenanceCostLabel')} type="number" step="0.01" value={form.maintenanceCostTotal} onChange={(e) => setForm({ ...form, maintenanceCostTotal: e.target.value })} />
                    <Input label={t('assetCreate.totalRepairCostLabel')} type="number" step="0.01" value={form.repairCostTotal} onChange={(e) => setForm({ ...form, repairCostTotal: e.target.value })} />
                    <Input label={t('assetCreate.currentMarketValueLabel')} type="number" step="0.01" value={form.currentMarketValue} onChange={(e) => setForm({ ...form, currentMarketValue: e.target.value })} />
                    <Input label={t('assetCreate.currentReplacementCostLabel')} type="number" step="0.01" value={form.currentReplacementCost} onChange={(e) => setForm({ ...form, currentReplacementCost: e.target.value })} />
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink/40 mb-2">Condition &amp; environment</p>
                  <div className="grid sm:grid-cols-3 gap-4">
                    <Input label={t('assetCreate.reliabilityScoreLabel')} type="number" min="0" max="100" value={form.assetReliability} onChange={(e) => setForm({ ...form, assetReliability: e.target.value })} />
                    <Input label={t('assetCreate.maintenanceComplianceLabel')} type="number" min="0" max="100" value={form.maintenanceCompliance} onChange={(e) => setForm({ ...form, maintenanceCompliance: e.target.value })} />
                    <Input label={t('assetCreate.criticalityScoreLabel')} type="number" min="0" max="100" value={form.criticalityScore} onChange={(e) => setForm({ ...form, criticalityScore: e.target.value })} />
                    <Select label={t('assetCreate.corrosionRiskLabel')} value={form.corrosionRisk} onChange={(e) => setForm({ ...form, corrosionRisk: e.target.value })}>
                      <option value="low">{t('assetCreate.levelLow')}</option><option value="moderate">{t('assetCreate.levelModerate')}</option><option value="high">{t('assetCreate.levelHigh')}</option>
                    </Select>
                    <Select label={t('assetCreate.dustExposureLabel')} value={form.dustExposure} onChange={(e) => setForm({ ...form, dustExposure: e.target.value })}>
                      <option value="low">{t('assetCreate.levelLow')}</option><option value="moderate">{t('assetCreate.levelModerate')}</option><option value="high">{t('assetCreate.levelHigh')}</option>
                    </Select>
                    <Select label={t('assetCreate.resaleDemandLabel')} value={form.resaleDemand} onChange={(e) => setForm({ ...form, resaleDemand: e.target.value })}>
                      <option value="low">{t('assetCreate.levelLow')}</option><option value="moderate">{t('assetCreate.levelModerate')}</option><option value="high">{t('assetCreate.levelHigh')}</option>
                    </Select>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => navigate(-1)}>{t('common.cancel')}</Button>
            <Button type="submit" disabled={loading}>{loading ? t('assetCreate.registering') : t('assetCreate.registerAsset')}</Button>
          </div>
        </Card>
      </form>
    </div>
  );
}
