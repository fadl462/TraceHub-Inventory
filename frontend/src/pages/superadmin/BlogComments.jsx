import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Check, X, Trash2, RefreshCw, MessageSquare, ChevronLeft, ChevronRight } from 'lucide-react';
import client from '../../api/client';
import { Button, Spinner } from '../../components/ui';

const TABS = ['pending', 'approved', 'rejected', 'all'];
const PAGE_SIZE = 25;

export default function BlogComments() {
  const [status, setStatus] = useState('pending');
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const load = useCallback(async (requestedPage = page) => {
    setLoading(true);
    try {
      const { data } = await client.get('/admin/blog-comments', {
        params: { status, page: requestedPage, pageSize: PAGE_SIZE },
      });
      setComments(data.comments || []);
      setTotal(Number(data.total || 0));
      setPage(Number(data.page || requestedPage));
      setTotalPages(Number(data.totalPages || 0));
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not load comments.');
    } finally {
      setLoading(false);
    }
  }, [status, page]);

  useEffect(() => { setPage(1); load(1); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (page > 1) load(page); }, [page]); // eslint-disable-line react-hooks/exhaustive-deps

  const moderate = async (comment, action) => {
    setBusyId(comment.id);
    try {
      await client.patch(`/admin/blog-comments/${encodeURIComponent(comment.id)}`, { action });
      toast.success(action === 'approve' ? 'Comment approved.' : 'Comment rejected.');
      await load(page);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Moderation action failed.');
    } finally {
      setBusyId('');
    }
  };

  const remove = async (comment) => {
    if (!window.confirm('Permanently delete this comment? This cannot be undone.')) return;
    setBusyId(comment.id);
    try {
      await client.delete(`/admin/blog-comments/${encodeURIComponent(comment.id)}`);
      toast.success('Comment deleted.');
      const nextPage = comments.length === 1 && page > 1 ? page - 1 : page;
      setPage(nextPage);
      await load(nextPage);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not delete comment.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Comment moderation</h1>
          <p className="text-sm text-ink/55 mt-1">Review reader comments before they appear publicly.</p>
        </div>
        <Button onClick={() => load(page)} disabled={loading}><RefreshCw size={15} className="mr-2" />Refresh</Button>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-ink/10 pb-3">
        {TABS.map((tab) => (
          <button key={tab} type="button" onClick={() => { setPage(1); setStatus(tab); }}
            className={`rounded-full px-4 py-2 text-sm font-medium capitalize transition-colors ${status === tab ? 'bg-primary text-white' : 'bg-ink/5 text-ink/65 hover:bg-ink/10'}`}>
            {tab}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between text-xs text-ink/50">
        <span>{total.toLocaleString()} {total === 1 ? 'comment' : 'comments'}</span>
        <span>{totalPages ? `Page ${page} of ${totalPages}` : 'Page 0 of 0'}</span>
      </div>

      {loading ? <div className="flex justify-center py-16"><Spinner size={28} /></div> :
        comments.length === 0 ? (
          <div className="rounded-2xl border border-ink/10 bg-surface p-10 text-center">
            <MessageSquare className="mx-auto mb-3 text-ink/30" size={28} />
            <p className="font-medium text-ink">No comments in this view.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {comments.map((comment) => (
              <article key={comment.id} className="rounded-2xl border border-ink/10 bg-surface p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">{comment.authorName}</p>
                    <p className="text-xs text-ink/45 mt-1">
                      {comment.postTitle} · {new Date(comment.createdAt).toLocaleString()} · {(comment.locale || 'en').toUpperCase()}
                    </p>
                    {comment.authorEmail && <p className="text-xs text-ink/45 mt-1">{comment.authorEmail}</p>}
                  </div>
                  <span className="rounded-full bg-ink/5 px-3 py-1 text-xs font-semibold capitalize text-ink/60">{comment.moderationStatus}</span>
                </div>
                <p className="text-sm text-ink/75 whitespace-pre-wrap leading-relaxed">{comment.body}</p>
                <div className="flex flex-wrap justify-end gap-2">
                  {comment.moderationStatus !== 'approved' && (
                    <Button disabled={!!busyId} onClick={() => moderate(comment, 'approve')}><Check size={14} className="mr-1" />Approve</Button>
                  )}
                  {comment.moderationStatus !== 'rejected' && (
                    <Button disabled={!!busyId} onClick={() => moderate(comment, 'reject')}><X size={14} className="mr-1" />Reject</Button>
                  )}
                  <Button disabled={!!busyId} onClick={() => remove(comment)}><Trash2 size={14} className="mr-1" />Delete</Button>
                </div>
              </article>
            ))}
          </div>
        )}

      {!loading && totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>
            <ChevronLeft size={15} className="mr-1" />Previous
          </Button>
          <span className="text-sm text-ink/55 tabular-nums">{page} / {totalPages}</span>
          <Button disabled={page >= totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))}>
            Next<ChevronRight size={15} className="ml-1" />
          </Button>
        </div>
      )}
    </div>
  );
}
