export default function LogoMarca({ url, nome = "Tem de Tudo" }) {
    if (url) {
        return <img src={url} alt={nome} className="lj-logo-img" />;
    }
    return (
        <svg className="lj-logo-svg" viewBox="0 0 360 72" role="img" aria-label={nome}>
            <circle cx="18" cy="16" r="7" fill="#60a5fa" />
            <circle cx="34" cy="10" r="6" fill="#f472b6" />
            <circle cx="48" cy="16" r="6" fill="#facc15" />
            <path d="M18 22v8M34 16v8M48 22v6" stroke="#94a3b8" strokeWidth="1.4" />
            <rect x="10" y="30" width="46" height="30" rx="6" fill="#c084fc" />
            <rect x="28" y="30" width="10" height="30" fill="#f5d0fe" />
            <rect x="8" y="24" width="50" height="10" rx="3" fill="#a855f7" />
            <rect x="28" y="24" width="10" height="10" fill="#fae8ff" />
            <path d="M33 26c-8-12-18-8-14 1 4 3 10 4 14 1 4 3 10 2 14-1 4-9-6-13-14-1z" fill="#fb7185" />
            <text x="70" y="36" fontFamily="Baloo 2, Anek Latin, sans-serif" fontSize="22" fontWeight="800">
                <tspan fill="#f59e0b">TEM </tspan>
                <tspan fill="#ec4899">DE </tspan>
                <tspan fill="#7c3aed">TUDO</tspan>
                <tspan fill="#6d28d9" fontSize="16"> VR</tspan>
            </text>
            <text x="70" y="54" fill="#8b5cf6" fontFamily="Anek Latin, Nunito, sans-serif" fontSize="11" fontWeight="600">
                Papelaria, Presentes e Personalizados
            </text>
        </svg>
    );
}
