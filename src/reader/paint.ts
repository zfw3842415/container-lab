import {
  AnnotationMode, OPS, type PDFDocumentProxy, type PDFPageProxy, type RenderTask,
} from 'pdfjs-dist/legacy/build/pdf.mjs'

type Operators = Awaited<ReturnType<PDFPageProxy['getOperatorList']>>

// Skip a trailing, entirely invisible OCR text stream only on an image-first
// scan. A visible string, path or subsequent image must still be painted.
const textOps = new Set<number>([
  OPS.beginText, OPS.endText, OPS.dependency, OPS.beginMarkedContent, OPS.beginMarkedContentProps,
  OPS.endMarkedContent, OPS.setTextRenderingMode, OPS.setFont, OPS.setCharSpacing, OPS.setWordSpacing,
  OPS.setLeading, OPS.setHScale, OPS.setTextRise, OPS.setTextMatrix, OPS.moveText, OPS.setLeadingMoveText,
  OPS.nextLine, OPS.setFillRGBColor, OPS.showText,
])

export function scanOnly({ fnArray, argsArray }: Operators) {
  const text = fnArray.indexOf(OPS.beginText)
  const image = fnArray.indexOf(OPS.paintImageXObject)
  if (image < 0 || image >= text) return undefined
  let hidden = false
  for (let i = text; i < fnArray.length; i++) {
    const op = fnArray[i]
    if (!textOps.has(op)) return undefined
    if (op === OPS.setTextRenderingMode) hidden = argsArray[i]?.[0] === 3
    if (op === OPS.showText && !hidden) return undefined
  }
  return (index: number) => index < text
}

export function bitmapScale(width: number, height: number, operators: Operators) {
  const image = operators.fnArray.indexOf(OPS.paintImageXObject)
  const nativeWidth = Number(operators.argsArray[image]?.[1])
  const target = Number.isFinite(nativeWidth) ? Math.min(2500, Math.max(1100, nativeWidth)) : 1800
  return Math.min(target / width, 3500 / height)
}

export function paintPage(
  pdf: PDFDocumentProxy, pageNumber: number, canvas: HTMLCanvasElement, setRatio: (ratio: number) => void,
) {
  let stopped = false
  let task: RenderTask | undefined
  const draw = async () => {
    let page: PDFPageProxy | undefined
    try {
      page = await pdf.getPage(pageNumber)
      if (stopped) return
      const base = page.getViewport({ scale: 1 })
      setRatio(base.width / base.height)
      const operators = await page.getOperatorList({ annotationMode: AnnotationMode.DISABLE })
      if (stopped) return
      const scale = bitmapScale(base.width, base.height, operators)
      const viewport = page.getViewport({ scale })
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      task = page.render({
        canvas, viewport,
        annotationMode: AnnotationMode.DISABLE,
        operationsFilter: scanOnly(operators),
      })
      await task.promise
    } finally {
      page?.cleanup()
    }
  }
  return {
    ready: draw(),
    cancel: () => {
      stopped = true
      task?.cancel()
    },
  }
}
