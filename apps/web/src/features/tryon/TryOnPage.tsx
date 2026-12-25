import { useEffect, useMemo, useRef, useState } from "react";
import type { Garment as WardrobeItem } from "../wardrobe/types/garment";
import { prepareGarment, bounds, type Garment } from "./engine/garment";
import { GarmentOverlay } from "./engine/GarmentOverlay";
import { PantsOverlay } from "./engine/PantsOverlay";
import { baseFit } from "./engine/mapping";
import { usePose } from "./engine/use-pose";
import { catalogRigs } from "./engine/rig";
import { sampleShirts, samplePants } from "./sampleCatalog";
import "./tryon.css";

async function imageBlob(src: string): Promise<Blob> {
  const response = await fetch(src);
  if (!response.ok) throw Error("Không đọc được ảnh trong tủ đồ.");
  return response.blob();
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

export function TryOnPage({ items }: { items: WardrobeItem[] }) {
  const available = items.filter(i => !i.archived && !i.deletedAt && !i.blocked && i.status !== "Đang giặt" && i.status !== "Tạm không dùng");
  const shirts = available.filter(i => i.category === "Áo" || i.category === "Áo khoác");
  const pants = available.filter(i => i.category === "Quần / váy" && !/váy/i.test(i.name));
  const [shirtId, setShirtId] = useState("");
  const [pantsId, setPantsId] = useState("");
  const [garment, setGarment] = useState<Garment | null>(null);
  const [pantsImage, setPantsImage] = useState<HTMLImageElement | null>(null);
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
  const sampleShirt = sampleShirts.find(i => i.id === shirtId);
  const shirt = sampleShirt ?? shirts.find(i => i.id === shirtId);
  const trouser = pantsId === samplePants.id ? samplePants : pants.find(i => i.id === pantsId);

  useEffect(() => {
    let cancelled = false;
    setGarment(null); setShirtError(""); setLoadingShirt(false);
    if (!shirtId) return;
    if (!shirt?.image) { setShirtError("Món này chưa có ảnh PNG/WebP trong suốt."); return; }
    setLoadingShirt(true);
    imageBlob(shirt.image).then(blob => prepareGarment(blob, shirt.name, sampleShirt ? catalogRigs[sampleShirt.catalogId] : undefined)).then(result => {
      if (sampleShirt) result.catalogId = sampleShirt.catalogId;
      if (!cancelled) setGarment(result);
    }).catch(error => {
      if (!cancelled) setShirtError(error instanceof Error ? error.message : "Không đọc được ảnh áo.");
    }).finally(() => { if (!cancelled) setLoadingShirt(false); });
    return () => { cancelled = true; };
  }, [shirtId, shirt?.image, shirt?.name, sampleShirt]);

  useEffect(() => {
    let cancelled = false;
    setPantsImage(null); setPantsError(""); setLoadingPants(false);
    if (!pantsId) return;
    if (!trouser?.image) { setPantsError("Món này chưa có ảnh PNG/WebP trong suốt."); return; }
    setLoadingPants(true);
    transparentPants(trouser.image).then(result => {
      if (!cancelled) setPantsImage(result);
    }).catch(error => {
      if (!cancelled) setPantsError(error instanceof Error ? error.message : "Không đọc được ảnh quần.");
    }).finally(() => { if (!cancelled) setLoadingPants(false); });
    return () => { cancelled = true; };
  }, [pantsId, trouser?.image]);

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
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      if (token !== generation.current || !video.current) { media.getTracks().forEach(t => t.stop()); return; }
      stream.current = media;
      video.current.srcObject = media;
      await video.current.play();
      if (token === generation.current) setLive(true);
    } catch (error) {
      if (token === generation.current) {
        stream.current?.getTracks().forEach(t => t.stop()); stream.current = null;
        setLive(false);
        setCameraError(error instanceof Error ? error.message : "Không mở được camera.");
      }
    } finally { if (token === generation.current) setStarting(false); }
  }
  const fit = useMemo(() => ({ ...baseFit, style: garment?.profile.style ?? "long" as const }), [garment]);
  const pose = usePose(video, live, { enabled: true, delegate: "CPU", tauMs: 85, inputWidth: 640, threshold: .55, fit });
  const options = useMemo(() => ({ opacity: 1, articulate: true, occlusion: false, quality: 1 }), []);

  return <section className="tryon-page">
    <header><h1>Phòng thử đồ</h1><p>Thử áo và quần từ tủ đồ bằng Camera 2D.</p></header>
    <div className="tryon-layout">
      <div className="tryon-controls">
        <label>Áo
          <select aria-label="Áo" value={shirtId} onChange={e => setShirtId(e.target.value)}>
            <option value="">Không mặc áo ảo</option>
            <optgroup label="Tủ đồ">{shirts.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</optgroup>
            <optgroup label="15 áo nam kiểm thử">{sampleShirts.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</optgroup>
          </select>
        </label>
        {loadingShirt && <p>Đang chuẩn bị áo…</p>}
        {shirtError && <p role="alert">{shirtError}</p>}
        <label>Quần
          <select aria-label="Quần" value={pantsId} onChange={e => setPantsId(e.target.value)}>
            <option value="">Không mặc quần ảo</option>
            {pants.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
            <option value={samplePants.id}>{samplePants.name}</option>
          </select>
        </label>
        {loadingPants && <p>Đang chuẩn bị quần…</p>}
        {pantsError && <p role="alert">{pantsError}</p>}
        <p>Chọn ảnh chính diện đã tách nền. Có thể tách nền khi thêm ảnh vào tủ đồ. Quần hiển thị phía sau gấu áo.</p>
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
          {live && pose.map?.data && garment && <GarmentOverlay garment={garment} map={pose.map} frame={pose.frame} mirror={mirror} options={options} video={video.current} />}
        </div>
        {!live && <p>Bật camera để xem hình thử đồ.</p>}
        {live && pose.map && !pose.map.data && <p>Hãy đứng chính diện và đưa vai vào khung hình.</p>}
      </div>
    </div>
  </section>;
}
