let newsRequest;

export function getOfficialNews() {
  if (!newsRequest) {
    newsRequest = fetch('/data/news.json')
      .then((response) => {
        if (!response.ok) throw new Error('Não foi possível carregar as notícias.');
        return response.json();
      })
      .catch((error) => {
        newsRequest = undefined;
        throw error;
      });
  }
  return newsRequest;
}
