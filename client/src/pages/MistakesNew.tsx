import { useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { createMistake, diagnose } from '../api/client';

export default function MistakesNew() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [content, setContent] = useState('');
  const [ocrHint, setOcrHint] = useState('');
  const [ocrBusy, setOcrBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleImage(file: File) {
    setOcrBusy(true);
    setOcrHint('正在加载识别引擎（首次较慢）…');
    setProgress(0);
    try {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('chi_sim+eng', 1, {
        logger: (m: { status: string; progress: number }) => {
          if (m.status === 'recognizing text') setProgress(Math.round(m.progress * 100));
        },
      });
      const { data } = await worker.recognize(file);
      await worker.terminate();
      setContent((prev) => (prev ? `${prev}\n${data.text}` : data.text));
      setOcrHint('识别完成。数学公式与符号可能不准，请务必核对修改后再提交。');
    } catch {
      setOcrHint('识别失败，可能是网络或引擎加载问题。请直接手动输入题目内容。');
    } finally {
      setOcrBusy(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!content.trim()) {
      setError('请输入错题内容');
      return;
    }
    setBusy(true);
    try {
      const { mistake } = await createMistake(content.trim());
      try {
        const result = await diagnose(mistake.id);
        navigate(`/diagnosis/${mistake.id}`, {
          state: { result: result.diagnosis, demo: result.demo },
          replace: true,
        });
      } catch {
        navigate('/mistakes', { state: { notice: '错题已保存，但诊断失败，可在错题本中重试。' }, replace: true });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <a href="/mistakes" className="text-sm text-blue-600 hover:underline">← 返回错题本</a>
      <h1 className="mt-4 text-2xl font-bold">录入一道错题</h1>
      <p className="mt-2 text-sm text-slate-600">
        用文字描述题目和你的错误做法。拍照识别仅作辅助，识别结果需你确认后才用于诊断。
      </p>

      <form onSubmit={submit} className="mt-6 space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <label htmlFor="content" className="text-sm font-semibold text-slate-700">错题内容</label>
            <button type="button" onClick={() => fileRef.current?.click()} disabled={ocrBusy}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-600 transition hover:border-blue-400 hover:text-blue-600 disabled:opacity-50">
              {ocrBusy ? `识别中 ${progress}%` : '拍照 / 上传图片识别'}
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleImage(f); e.target.value = ''; }} />
          </div>
          <textarea id="content" value={content} onChange={(e) => { setContent(e.target.value); setOcrHint(''); }}
            rows={10} placeholder="例如：解方程 x²−5x+6=0 时只写了一个根 x=2，漏掉了 x=3……"
            className="mt-3 w-full resize-y rounded-lg border border-slate-300 p-3 text-sm leading-relaxed outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
          {ocrHint && (
            <p className={`mt-2 rounded-lg px-3 py-2 text-xs ${ocrHint.includes('失败') ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-700'}`}>
              {ocrHint}
            </p>
          )}
          <p className="mt-3 text-xs text-slate-400">
            提示：图片只在本机识别，不会上传服务器；请写明题目、你的答案和正确做法，诊断会更准确。
          </p>
        </div>

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

        <div className="flex items-center gap-3">
          <button type="submit" disabled={busy || ocrBusy}
            className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50">
            {busy ? '诊断中…' : '保存并进行 AI 诊断'}
          </button>
          <span className="text-xs text-slate-400">诊断约需几秒</span>
        </div>
      </form>
    </div>
  );
}
