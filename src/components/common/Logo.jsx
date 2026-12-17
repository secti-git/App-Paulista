export default function Logo({ imageSrc = '/images/paulista.png' }) {
  return (
    <a className="logo" href="/#inicio" aria-label="Prefeitura do Paulista, início">
      <img src={imageSrc} alt="Prefeitura Municipal do Paulista" />
    </a>
  );
}
