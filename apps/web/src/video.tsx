import { type ReviewVideo, youtubeRef } from "@thayquyt/contracts";
import { Icon } from "@thayquyt/ui";
import { timecode } from "./lib/time.ts";

/** Trình phát YouTube bản ít theo dõi, kèm đường mở thẳng khi trường chặn nhúng. */
export function VideoFrame({ link, title }: { link: string; title: string }) {
  const video = youtubeRef(link);
  if (!video) return null;
  const { id, start } = video;
  return (
    <figure>
      <iframe
        className="aspect-video w-full rounded-lg border border-ke"
        src={`https://www.youtube-nocookie.com/embed/${id}${start > 0 ? `?start=${start}` : ""}`}
        title={title}
        loading="lazy"
        allow="fullscreen; picture-in-picture"
        referrerPolicy="strict-origin-when-cross-origin"
      />
      <figcaption className="mt-1 text-sm">
        {title}.{" "}
        <a
          href={`https://www.youtube.com/watch?v=${id}${start > 0 ? `&t=${start}s` : ""}`}
          target="_blank"
          rel="noreferrer"
        >
          Không xem được? Mở trên YouTube
        </a>
      </figcaption>
    </figure>
  );
}

/** Các video ôn lại. Bấm vào mới nạp trình phát, để trang nhẹ và chưa gọi tới YouTube. */
export function VideoList({
  videos,
  watching,
  onWatch,
}: {
  videos: ReviewVideo[];
  /** Video đang mở, null là chưa mở cái nào. */
  watching: number | null;
  onWatch: (index: number | null) => void;
}) {
  return (
    <ul className="grid gap-3">
      {videos.map(({ title, link }, i) => {
        const open = watching === i;
        const start = youtubeRef(link)?.start ?? 0;
        return (
          <li key={i} className="grid gap-2">
            <button
              type="button"
              aria-expanded={open}
              className="tq-nut max-w-full justify-self-start gap-2 text-left"
              data-kieu="secondary"
              onClick={() => onWatch(open ? null : i)}
            >
              <span className="shrink-0">
                <Icon name={open ? "close" : "play"} />
              </span>
              <span className="min-w-0 wrap-anywhere">{title}</span>
              {start > 0 && (
                <span className="shrink-0 text-sm font-normal text-muc-nhat">
                  từ {timecode(start)}
                </span>
              )}
            </button>
            {open && <VideoFrame link={link} title={title} />}
          </li>
        );
      })}
    </ul>
  );
}
