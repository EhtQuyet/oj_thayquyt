import {
  type OwnPost,
  type PostKind,
  type SavePostBody,
  savePostBodySchema,
} from "@thayquyt/contracts";
import { Button, Chips, SelectField, TextAreaField, TextField, useConfirm } from "@thayquyt/ui";
import { useCallback, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { CreateButton } from "../../create-button.tsx";
import { FilePick } from "../../file-pick.tsx";
import { Lamp } from "../../lamp.tsx";
import { POST_KINDS, postDesk } from "../../lib/community.ts";
import { contests } from "../../lib/contests.ts";
import { dateOf, submittedAt } from "../../lib/time.ts";
import { useLoad } from "../../lib/use-load.ts";
import { LinkedText } from "../../linked-text.tsx";
import { ListFrame, useQuickFind } from "../../list-frame.tsx";
import { LoadView } from "../../load-view.tsx";
import { NotHere } from "../../not-here.tsx";
import { DeskHead } from "../../page-head.tsx";
import { ActionLink } from "../../primary-link.tsx";
import { RowActions, RowLink } from "../../row-actions.tsx";
import { TaskFailure, useTask } from "../../task.tsx";
import { postUrl } from "../posts/parts.tsx";
import { NewForm } from "./classes/parts.tsx";
import { Part, StudentPreview, useEditor } from "./use-editor.tsx";

export function TeachPostsPage() {
  const { state, retry } = useLoad(postDesk.list);
  return (
    <>
      <title>Bảng tin - ThayQuyt</title>
      <DeskHead
        icon="news"
        title="Bảng tin"
        lead="Bài đã đăng hiện ở trang chủ, ai cũng đọc được."
        actions={
          <CreateButton label="Bài mới">
            {() => (
              <NewForm
                label="Tên bài viết"
                placeholder="Contest cuối tuần này"
                action="Tạo và viết"
                max={140}
                create={async (title) => {
                  const draft: SavePostBody = {
                    title,
                    kind: "news",
                    body: "",
                    imageId: null,
                    pinned: false,
                    published: false,
                  };
                  return `/soan/bang-tin/${(await postDesk.create(draft)).id}`;
                }}
              />
            )}
          </CreateButton>
        }
      />
      <LoadView state={state} retry={retry} what="các bài viết">
        {(items) => <List items={items} />}
      </LoadView>
    </>
  );
}

const COLUMNS = "md:grid-cols-[minmax(0,2fr)_8rem_minmax(0,1fr)_10rem_7rem]";

function List({ items }: { items: OwnPost[] }) {
  const { found, box } = useQuickFind(items);
  return (
    <ListFrame title="Các bài viết" count={items.length} tools={box}>
      {found.length === 0 && (
        <p>
          {items.length === 0 ? "Chưa có bài nào. Bấm Bài mới để viết." : "Không có bài nào khớp."}
        </p>
      )}
      <ul className="tq-ds" hidden={found.length === 0}>
        <li aria-hidden="true" className={`tq-dau-bang grid gap-x-6 max-md:hidden ${COLUMNS}`}>
          <span>Bài viết</span>
          <span>Loại</span>
          <span>Trạng thái</span>
          <span>Phản hồi</span>
          <span>Thao tác</span>
        </li>
        {found.map((post) => (
          <li key={post.id} className={`grid items-center gap-x-6 gap-y-1.5 ${COLUMNS}`}>
            <div className="min-w-0">
              <Link to={`/soan/bang-tin/${post.id}`} className="tq-phu-dong wrap-anywhere">
                {post.title}
              </Link>
              <p className="text-sm text-muc-nhat">
                {post.author}
                {post.pinned && ", đang ghim"}
              </p>
            </div>
            <span>{POST_KINDS[post.kind]}</span>
            <Lamp den={post.publishedAt ? "xanh" : undefined}>
              {post.publishedAt ? `Đăng ${dateOf(post.publishedAt)}` : "Bản nháp"}
            </Lamp>
            <span className="text-sm text-muc-nhat">
              {post.likes} thích, {post.comments} bình luận
            </span>
            <RowActions>
              <RowLink to={`/soan/bang-tin/${post.id}`} icon="edit" about={post.title}>
                Sửa
              </RowLink>
            </RowActions>
          </li>
        ))}
      </ul>
    </ListFrame>
  );
}

export function TeachPostPage() {
  const { id = "" } = useParams();
  const load = useCallback(() => postDesk.get(id), [id]);
  const { state, retry } = useLoad(load);
  return (
    <LoadView page state={state} retry={retry} what="bài viết">
      {(post) =>
        post ? (
          <Editor key={post.id} initial={post} />
        ) : (
          <NotHere title="Không có bài viết này">
            <Link to="/soan/bang-tin">Về danh sách</Link>
          </NotHere>
        )
      }
    </LoadView>
  );
}

type Draft = SavePostBody & { image: OwnPost["image"] };
const toDraft = (post: OwnPost): OwnPost & Draft => ({
  ...post,
  imageId: post.image?.id ?? null,
  published: post.publishedAt !== null,
});

function Editor({ initial }: { initial: OwnPost }) {
  const { item, setItem, content, unsaved, errors, edit, leaveDialog, formProps, saveBar } =
    useEditor<OwnPost & Draft, Draft, typeof savePostBodySchema>({
      initial: toDraft(initial),
      schema: savePostBodySchema,
      send: async (body) => toDraft(await postDesk.save(initial.id, body)),
    });
  const { busy, failure, run } = useTask();
  const [ask, dialog] = useConfirm();
  const [gone, setGone] = useState(false);
  const navigate = useNavigate();
  const live = item.published;
  const { state: contestList, retry: retryContests } = useLoad(contests.list);
  const publicContests =
    contestList.status === "ready"
      ? contestList.data.items.filter(({ audience }) => audience === "public")
      : [];

  const move = (published: boolean) =>
    run(async () =>
      setItem(
        toDraft(await postDesk.save(item.id, savePostBodySchema.parse({ ...item, published }))),
      ),
    );
  async function remove() {
    const yes = await ask({
      title: `Xoá "${item.title}"?`,
      text: `Bài viết cùng ${item.likes} lượt thích và ${item.comments} bình luận mất hẳn, không lấy lại được.`,
      action: "Xoá bài viết",
    });
    if (!yes) return;
    if (await run(() => postDesk.remove(item.id))) {
      setGone(true);
      await navigate("/soan/bang-tin");
    }
  }
  if (gone) return null;
  return (
    <>
      <title>{`${item.title} - ThayQuyt`}</title>
      {leaveDialog}
      {dialog}
      <DeskHead
        icon="news"
        title={item.title}
        back={{ to: "/soan/bang-tin", label: "Bảng tin" }}
        actions={
          <>
            {live && (
              <ActionLink icon="view" to={postUrl(item.id)}>
                Xem bài
              </ActionLink>
            )}
            {!live && (
              <Button icon="trash" variant="danger" disabled={busy} onClick={() => void remove()}>
                Xoá
              </Button>
            )}
            <Button
              icon="close"
              variant={live ? "secondary" : "primary"}
              disabled={busy || unsaved || item.body === ""}
              onClick={() => void move(!live)}
            >
              {live ? "Rút về bản nháp" : "Đăng bài"}
            </Button>
          </>
        }
      >
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
          <Lamp den={live ? "xanh" : undefined}>
            {item.publishedAt ? `Đăng ${submittedAt(item.publishedAt)}` : "Bản nháp"}
          </Lamp>
          {!live && (unsaved || item.body === "") && (
            <span className="text-sm text-muc-nhat">
              Viết nội dung và lưu trước rồi mới đăng được.
            </span>
          )}
          {live && unsaved && (
            <span className="text-sm text-muc-nhat">
              Bài đang hiện: lưu là mọi người thấy ngay.
            </span>
          )}
        </p>
        <TaskFailure failure={failure} />
      </DeskHead>
      <div className="mt-4 grid items-start gap-5 xl:grid-cols-2">
        <form {...formProps} className="grid min-w-0 gap-5">
          {saveBar}
          <Part title="Nội dung">
            <TextField
              name="title"
              label="Tên bài viết"
              maxLength={140}
              value={content.title}
              error={errors.title}
              onChange={(e) => edit({ title: e.target.value })}
            />
            <Chips
              name="kind"
              legend="Loại"
              options={Object.entries(POST_KINDS).map(([value, label]) => ({ value, label }))}
              value={content.kind}
              onChange={(kind) => edit({ kind: kind as PostKind })}
            />
            <SelectField
              name="contestId"
              label="Cuộc thi liên kết"
              hint="Lịch, trạng thái và số bài tự cập nhật. Tránh ghi lịch trong nội dung hoặc ảnh bìa."
              value={content.contestId ?? ""}
              error={errors.contestId}
              onChange={(e) => edit({ contestId: e.target.value || null })}
            >
              <option value="">Không liên kết</option>
              {content.contestId && !publicContests.some(({ id }) => id === content.contestId) && (
                <option value={content.contestId}>Cuộc thi đã liên kết</option>
              )}
              {publicContests.map(({ id, title }) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </SelectField>
            {contestList.status === "error" && (
              <Button variant="secondary" onClick={retryContests}>
                Tải lại danh sách cuộc thi
              </Button>
            )}
            <TextAreaField
              name="body"
              label="Bài viết"
              hint="Chữ thường, xuống dòng giữ nguyên. Địa chỉ web tự thành liên kết."
              rows={14}
              value={content.body}
              error={errors.body}
              onChange={(e) => edit({ body: e.target.value })}
            />
          </Part>
          <Part title="Ảnh và vị trí">
            <div>
              <FilePick
                purpose="lesson_image"
                label="Chọn ảnh bìa"
                value={content.image}
                onPicked={(image) => edit({ image, imageId: image.id })}
              />
              {content.image && (
                <Button
                  variant="secondary"
                  className="mt-3"
                  onClick={() => edit({ image: null, imageId: null })}
                >
                  Bỏ ảnh
                </Button>
              )}
            </div>
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="size-5"
                checked={content.pinned}
                onChange={(e) => edit({ pinned: e.target.checked })}
              />
              Ghim lên đầu bảng tin
            </label>
          </Part>
        </form>
        <StudentPreview title={content.title}>
          {content.image && (
            <img
              src={content.image.url}
              alt=""
              width="1200"
              height="525"
              className="tq-anh-bia mb-5"
            />
          )}
          {content.body ? (
            <LinkedText>{content.body}</LinkedText>
          ) : (
            <p className="text-muc-nhat">Chưa có nội dung.</p>
          )}
        </StudentPreview>
      </div>
    </>
  );
}
