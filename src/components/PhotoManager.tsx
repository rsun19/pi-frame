"use client";
import AddPhotoAlternateIcon from "@mui/icons-material/AddPhotoAlternate";
import DeleteIcon from "@mui/icons-material/Delete";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import ImageList from "@mui/material/ImageList";
import ImageListItem from "@mui/material/ImageListItem";
import ImageListItemBar from "@mui/material/ImageListItemBar";
import LinearProgress from "@mui/material/LinearProgress";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { type ChangeEvent, useState } from "react";
import { preparePhoto } from "@/lib/client/prepare-photo";
import { useLive } from "@/lib/client/useLive";
import { LIVE_ENDPOINTS, type Live } from "@/lib/live";
import { photoUrl, UPLOAD_KEY_HEADER } from "@/lib/photos";

type Props = { initial: Live<string[]>; uploadKey: string };
type Progress = { done: number; total: number };

export function PhotoManager({ initial, uploadKey }: Props) {
  const [live, refresh] = useLive("photos", initial);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const photos = live.data ?? [];

  async function send(path: string, init: RequestInit): Promise<void> {
    const response = await fetch(path, { ...init, headers: { [UPLOAD_KEY_HEADER]: uploadKey } });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      throw new Error(body?.error ?? `Upload failed (${response.status})`);
    }
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    event.target.value = "";
    if (!files.length) return;

    const failures: string[] = [];
    setFailed([]);
    setProgress({ done: 0, total: files.length });
    // One at a time keeps the phone's memory use low and the Pi's load gentle.
    for (const [index, file] of files.entries()) {
      try {
        await send(LIVE_ENDPOINTS.photos, { method: "POST", body: await preparePhoto(file) });
      } catch (error) {
        failures.push(`${file.name}: ${error instanceof Error ? error.message : String(error)}`);
      }
      setProgress({ done: index + 1, total: files.length });
    }

    setProgress(null);
    setFailed(failures);
    const added = files.length - failures.length;
    if (added) setMessage(`Added ${added} photo${added === 1 ? "" : "s"} to the frame`);
    await refresh();
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    try {
      await send(`${LIVE_ENDPOINTS.photos}/${pendingDelete}`, { method: "DELETE" });
      setMessage("Photo removed");
    } catch (error) {
      setFailed([error instanceof Error ? error.message : String(error)]);
    } finally {
      setPendingDelete(null);
      await refresh();
    }
  }

  return (
    <Stack spacing={3}>
      <Button
        component="label"
        variant="contained"
        size="large"
        startIcon={<AddPhotoAlternateIcon />}
        disabled={progress !== null}
        sx={{ py: 2 }}
      >
        {progress ? `Adding ${progress.done + 1} of ${progress.total}…` : "Choose photos"}
        <input hidden type="file" accept="image/*" multiple onChange={upload} />
      </Button>

      {progress && <LinearProgress variant="determinate" value={(progress.done / progress.total) * 100} />}

      {failed.length > 0 && (
        <Alert severity="error" onClose={() => setFailed([])}>
          {failed.map((failure) => (
            <div key={failure}>{failure}</div>
          ))}
        </Alert>
      )}

      <Typography variant="overline" color="text.secondary">
        On the frame · {photos.length}
      </Typography>

      <ImageList cols={3} gap={8} sx={{ m: 0 }}>
        {photos.map((id) => (
          <ImageListItem key={id} sx={{ aspectRatio: "1", overflow: "hidden", borderRadius: 1 }}>
            <img src={photoUrl(id, "thumb")} alt="" loading="lazy" />
            <ImageListItemBar
              position="top"
              sx={{ background: "transparent" }}
              actionIcon={
                <IconButton aria-label="Remove photo" onClick={() => setPendingDelete(id)} sx={{ bgcolor: "background.paper", m: 0.5 }}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              }
            />
          </ImageListItem>
        ))}
      </ImageList>

      <Dialog open={pendingDelete !== null} onClose={() => setPendingDelete(null)}>
        <DialogTitle>Remove this photo?</DialogTitle>
        <DialogContent>It will be deleted from the frame.</DialogContent>
        <DialogActions>
          <Button onClick={() => setPendingDelete(null)}>Keep</Button>
          <Button color="error" onClick={confirmDelete}>
            Remove
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={message !== null} autoHideDuration={3000} onClose={() => setMessage(null)} message={message} />
    </Stack>
  );
}
