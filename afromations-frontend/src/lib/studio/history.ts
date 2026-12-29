// The chat and its pictures are kept on the creator's own device, so a reload or a
// link in the footer does not lose work they paid their provider for.
const open = () => new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open('hana', 1)
  request.onupgradeneeded = () => request.result.createObjectStore('chat')
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction('chat', mode)
    const request = work(tx.objectStore('chat'))
    tx.oncomplete = () => { db.close(); resolve(request.result) }
    tx.onerror = () => { db.close(); reject(tx.error) }
  })
}

export const loadChat = <T>() => run<T[] | undefined>('readonly', (s) => s.get('messages')).then((m) => m ?? [])
export const saveChat = <T>(messages: T[]) => run('readwrite', (s) => s.put(messages, 'messages'))
export const clearChat = () => run('readwrite', (s) => s.delete('messages'))
