import { useEffect, useMemo, useRef, useState } from "react";
import type { Garment as WardrobeItem } from "../wardrobe/types/garment";
import { prepareGarment, bounds, type Garment } from "./engine/garment";
import { GarmentOverlay } from "./engine/GarmentOverlay";
import { PantsOverlay } from "./engine/PantsOverlay";
import { baseFit } from "./engine/mapping";
import { usePose } from "./engine/use-pose";
import { cameraMessage, requestCamera } from "./engine/camera";
import { WardrobeShelf, type CutoutState } from "./WardrobeShelf";
import { wardrobeImage, hasCutout } from "../wardrobe/services/wardrobeImage";
import { OnePieceOverlay } from "./engine/OnePieceOverlay";
import "./tryon.css";

async function imageBlob(src: string): Promise<Blob> {
  const response = await fetch(src);
  if (!response.ok) throw Error("Không đọc được ảnh trong tủ đồ.");
  return response.blob();
}

async function cameraImage(item: WardrobeItem): Promise<Blob> {
  return item.tryOnImage ? imageBlob(item.tryOnImage) : wardrobeImage(item);
}

function garmentKind(item: WardrobeItem): "top" | "dress" | "skirt" | "pants" | null {
  if (item.category === "Áo" || item.category === "Áo khoác") return "top";
  if (item.category === "Váy liền") return "dress";
  if (item.category === "Quần / váy") return /váy|skirt/i.test(item.name) ? "skirt" : "pants";
  return null;
}

async function transparentPants(src: string) {
  const blob = await imageBlob(src);
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1000 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw Error("Không thể đọc ảnh quần.");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    bounds(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
    const result = new Image();
    result.src = canvas.toDataURL("image/png");
    await result.decode();
    return result;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function TryOnPage({ items, openWardrobe }: {
  items: WardrobeItem[];
  openWardrobe: () => void;
}) {
  const available = items.filter(i => !i.archived && !i.deletedAt && !i.blocked && i.status !== "Đang giặt" && i.status !== "Tạm không dùng");
  const shirts = available.filter(i => ["top", "dress", "skirt"].includes(garmentKind(i) ?? ""));
  const pants = available.filter(i => garmentKind(i) === "pants");
  const [shirtId, setShirtId] = useState("");
  const [pantsId, setPantsId] = useState("");
  const [garment, setGarment] = useState<Garment | null>(null);
  const [pantsImage, setPantsImage] = useState<HTMLImageElement | null>(null);
  const [onePieceImage, setOnePieceImage] = useState<HTMLImageElement | null>(null);
  const [shirtError, setShirtError] = useState("");
  const [pantsError, setPantsError] = useState("");
  const [loadingShirt, setLoadingShirt] = useState(false);
  const [loadingPants, setLoadingPants] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const [live, setLive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [mirror, setMirror] = useState(true);
  const shirt = shirts.find(i => i.id === shirtId);
  const onePiece = shirt && (garmentKind(shirt) === "dress" || garmentKind(shirt) === "skirt");
  const trouser = pants.find(i => i.id === pantsId);
  const [cutouts, setCutouts] = useState<Record<string, CutoutState>>({});

  useEffect(() => {
    let cancelled = false;
    const candidates = items.filter(i => garmentKind(i) !== null);
    setCutouts({});
    Promise.all(candidates.map(async item => {
      try {
        const ready = await hasCutout(await cameraImage(item));
        return [item.id, ready ? "ready" : "needs-cutout"] as const;
      } catch { return [item.id, "unavailable"] as const; }
    })).then(entries => { if (!cancelled) setCutouts(Object.fromEntries(entries)); });
    return () => { cancelled = true; };
  }, [items]);

  useEffect(() => {
    let cancelled = false;
    setGarment(null); setOnePieceImage(null); setShirtError(""); setLoadingShirt(false);
    if (!shirtId || !shirt || cutouts[shirtId] !== "ready") return;
    setLoadingShirt(true);
    cameraImage(shirt).then(async blob => {
      if (garmentKind(shirt) === "dress" || garmentKind(shirt) === "skirt") {
        const url = URL.createObjectURL(blob);
        try {
          const result = await transparentPants(url);
          if (!cancelled) setOnePieceImage(result);
        } finally { URL.revokeObjectURL(url); }
      } else {
        const result = await prepareGarment(blob, shirt.name);
        if (!cancelled) setGarment(result);
      }
    }).catch(error => {
      if (!cancelled) setShirtError(error instanceof Error ? error.message : "Không đọc được ảnh áo.");
    }).finally(() => { if (!cancelled) setLoadingShirt(false); });
    return () => { cancelled = true; };
  }, [shirtId, shirt?.image, shirt?.tryOnImage, shirt?.tile, shirt?.name, cutouts[shirtId]]);

  useEffect(() => {
    let cancelled = false;
    setPantsImage(null); setPantsError(""); setLoadingPants(false);
    if (!pantsId || !trouser || cutouts[pantsId] !== "ready") return;
    setLoadingPants(true);
    cameraImage(trouser).then(blob => URL.createObjectURL(blob)).then(async url => {
      try { return await transparentPants(url); } finally { URL.revokeObjectURL(url); }
    }).then(result => {
      if (!cancelled) setPantsImage(result);
    }).catch(error => {
      if (!cancelled) setPantsError(error instanceof Error ? error.message : "Không đọc được ảnh quần.");
    }).finally(() => { if (!cancelled) setLoadingPants(false); });
    return () => { cancelled = true; };
  }, [pantsId, trouser?.image, trouser?.tryOnImage, trouser?.tile, cutouts[pantsId]]);

  function stopCamera() {
    generation.current++;
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setLive(false); setStarting(false);
  }
  useEffect(() => () => {
    generation.current++;
    stream.current?.getTracks().forEach(track => track.stop());
  }, []);
  async function startCamera() {
    const token = ++generation.current;
    setCameraError(""); setStarting(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Error("Camera cần HTTPS hoặc localhost và trình duyệt hỗ trợ.");
      const media = await requestCamera(navigator.mediaDevices);
      if (token !== generation.current || !video.current) { media.getTracks().forEach(t => t.stop()); return; }
      stream.current = media;
      video.current.srcObject = media;
      let timeout: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          video.current.play(),
          new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error("Camera chưa phát hình. Hãy đóng ứng dụng đang dùng camera rồi thử lại.")), 15000); }),
        ]);
      } finally { if (timeout) clearTimeout(timeout); }
      if (token === generation.current) setLive(true);
    } catch (error) {
      if (token === generation.current) {
        stream.current?.getTracks().forEach(t => t.stop()); stream.current = null;
        if (video.current) video.current.srcObject = null;
        setLive(false);
        setCameraError(cameraMessage(error));
      }
    } finally { if (token === generation.current) setStarting(false); }
  }
  const fit = useMemo(() => ({ ...baseFit, style: garment?.profile.style ?? "long" as const }), [garment]);
  const pose = usePose(video, live, { enabled: true, delegate: "CPU", tauMs: 85, inputWidth: 640, threshold: .55, fit });
  const options = useMemo(() => ({ opacity: 1, articulate: true, occlusion: false, quality: 1 }), []);

  return <section className="tryon-page">
    <header><h1>Phòng thử đồ</h1><p>Thử trang phục từ tủ đồ bằng Camera 2D.</p></header>
    <div className="tryon-layout">
      <div className="tryon-controls">
        <WardrobeShelf title="Áo và váy trong tủ" items={shirts} selected={shirtId}
          states={cutouts} onSelect={id => {
            setShirtId(id);
            if (shirts.some(i => i.id === id && garmentKind(i) !== "top")) setPantsId("");
          }} />
        {loadingShirt && <p>Đang chuẩn bị áo…</p>}
        {shirtError && <p role="alert">{shirtError}</p>}
        {!onePiece && <WardrobeShelf title="Quần trong tủ" items={pants} selected={pantsId}
          states={cutouts} onSelect={setPantsId} />}
        {loadingPants && <p>Đang chuẩn bị quần…</p>}
        {pantsError && <p role="alert">{pantsError}</p>}
        {Object.values(cutouts).some(state => state === "needs-cutout" || state === "unavailable") &&
          <p>Món chưa có ảnh thử sẽ bị làm mờ. Mở tủ đồ, sửa món và tách nền một lần để dùng trên camera.</p>}
        <button onClick={openWardrobe}>Mở tủ đồ</button>
        {live || starting ? <button onClick={stopCamera}>Tắt camera</button> :
          <button className="primary" onClick={startCamera}>Bật camera</button>}
        <label className="tryon-check"><input type="checkbox" checked={mirror} onChange={e => setMirror(e.target.checked)} /> Gương</label>
        {cameraError && <p role="alert">{cameraError}</p>}
        <p role="status">{starting ? "Đang mở camera…" : pose.status}</p>
      </div>
      <div className="tryon-stage">
        <div className="tryon-frame">
          <video ref={video} muted playsInline style={{ transform: mirror ? "scaleX(-1)" : undefined }} />
          {live && pose.frame && pose.map?.data && pantsImage && <PantsOverlay frame={pose.frame} image={pantsImage} mirror={mirror} map={pose.map} garment={garment} />}
          {live && pose.map?.data && pose.frame && onePieceImage && onePiece &&
            <OnePieceOverlay frame={pose.frame} map={pose.map} image={onePieceImage} mirror={mirror}
              kind={garmentKind(shirt!) === "skirt" ? "skirt" : "dress"} />}
          {live && pose.map?.data && garment && <GarmentOverlay garment={garment} map={pose.map} frame={pose.frame} mirror={mirror} options={options} video={video.current} />}
        </div>
        {!live && <p>Bật camera để xem hình thử đồ.</p>}
        {live && pose.map && !pose.map.data && <p>Hãy đứng chính diện và đưa vai vào khung hình.</p>}
      </div>
    </div>
  </section>;
}
