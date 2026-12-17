export async function api(path, { body, ...options } = {}) {
  const response = await fetch(path, {
    credentials: 'same-origin',
    ...options,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data;
  try { data = await response.json(); } catch { throw new Error('Não foi possível conectar ao servidor. Tente novamente.'); }
  if (!response.ok) {
    const error = new Error(data.error || 'Não foi possível concluir a operação.');
    error.status = response.status;
    throw error;
  }
  return data;
}
