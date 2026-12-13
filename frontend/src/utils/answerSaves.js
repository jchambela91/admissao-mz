// Serializa por questão. Se o último pedido falhar, só se repõe uma escolha
// confirmada pela API, nunca outra escolha ainda em trânsito.
export function answerSaves() {
    const pending = new Map();
    return {
        get size() { return pending.size; },
        async flush() { await Promise.all([...pending.values()].map(e => e.tail)); },
        save(id, previous, answer, send, onError) {
            const entry = pending.get(id) || { saved: previous, tail: Promise.resolve() };
            pending.set(id,entry);
            const task = entry.tail.then(async () => {
                try {
                    await send(answer);
                    entry.saved = answer;
                } catch (error) {
                    if (task === entry.tail) onError(error,entry.saved);
                } finally {
                    if (entry.tail === task) pending.delete(id);
                }
            });
            entry.tail = task;
            return task;
        }
    };
}
