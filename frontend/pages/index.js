import Link from "next/link";
import Head from "next/head";

export default function Home() {
  return (
    <div className="min-h-screen bg-[#020817] font-sans text-gray-100 overflow-hidden relative selection:bg-blue-500/30">
      <Head>
        <title>GenidoChaYat - Santé Numérique d'Excellence</title>
      </Head>

      {/* Decorative Background Elements */}
      <div className="fixed top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-600/20 blur-[120px] mix-blend-screen animate-pulse"></div>
        <div className="absolute top-[20%] right-[-10%] w-[35%] h-[50%] rounded-full bg-indigo-600/20 blur-[150px] mix-blend-screen" style={{ animation: "pulse 8s infinite alternate" }}></div>
        <div className="absolute bottom-[-20%] left-[20%] w-[50%] h-[40%] rounded-full bg-cyan-800/20 blur-[120px] mix-blend-screen"></div>
      </div>

      {/* Header - Glassmorphism */}
      <header className="fixed top-0 w-full z-50 transition-all duration-300 border-b border-white/5 bg-[#020817]/60 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-2 cursor-pointer">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center font-bold text-white shadow-[0_0_15px_rgba(59,130,246,0.5)]">
              G
            </div>
            <span className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400 tracking-tight">
              GenidoChaYat
            </span>
          </div>
          <nav className="hidden md:flex space-x-8">
            <a href="#about" className="text-sm font-medium text-gray-300 hover:text-white transition-colors">Plateforme</a>
            <a href="#ecosystem" className="text-sm font-medium text-gray-300 hover:text-white transition-colors">Fondation M6</a>
            <a href="#innovation" className="text-sm font-medium text-gray-300 hover:text-white transition-colors">Innovation</a>
          </nav>
          <div>
            <Link
              href="/auth/login"
              className="relative inline-flex h-10 items-center justify-center p-[1px] overflow-hidden rounded-full font-medium"
            >
              <span className="absolute inset-[-10%] animate-[spin_2s_linear_infinite] bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-500" style={{ padding: "20px" }} />
              <span className="inline-flex h-full w-full items-center justify-center rounded-full bg-slate-950 px-6 py-1 text-sm font-medium text-white backdrop-blur-3xl hover:bg-slate-900 transition-colors">
                Espace Professionnel
              </span>
            </Link>
          </div>
        </div>
      </header>

      <main className="pt-32 pb-16">
        {/* Hero Section */}
        <section className="relative px-6 lg:px-8 max-w-7xl mx-auto flex flex-col items-center justify-center min-h-[75vh] text-center">
          <div className="inline-flex items-center rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-sm font-medium text-blue-300 mb-8 backdrop-blur-sm">
            <span className="flex h-2 w-2 rounded-full bg-blue-500 mr-2 animate-pulse"></span>
            Version 2.0 - Le futur de la santé est là
          </div>
          
          <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight mb-8 leading-tight">
            L'Excellence <br className="hidden md:block" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-400 to-cyan-300 drop-shadow-sm">
              Digitale au Service de la Santé
            </span>
          </h1>
          
          <p className="mt-4 text-lg md:text-xl text-gray-400 max-w-3xl mb-12 font-light leading-relaxed">
            Un écosystème intelligent, sécurisé et souverain pour révolutionner le parcours de soins au Maroc. Des hôpitaux universitaires jusqu'au suivi patient individuel.
          </p>
          
          <div className="flex flex-col sm:flex-row space-y-4 sm:space-y-0 sm:space-x-6">
            <Link
              href="/auth/login"
              className="px-8 py-4 rounded-full bg-blue-600 text-white font-semibold shadow-[0_0_40px_rgba(37,99,235,0.4)] hover:shadow-[0_0_60px_rgba(37,99,235,0.6)] hover:bg-blue-500 transition-all duration-300 transform hover:-translate-y-1"
            >
              Démarrer l'Expérience
            </Link>
            <a
              href="#about"
              className="px-8 py-4 rounded-full bg-white/5 border border-white/10 text-white font-semibold backdrop-blur-md hover:bg-white/10 transition-all duration-300"
            >
              Découvrir la plateforme
            </a>
          </div>

          <div className="mt-24 w-full max-w-5xl rounded-2xl border border-white/10 p-2 bg-black/40 backdrop-blur-xl shadow-2xl relative">
            <div className="absolute inset-0 bg-gradient-to-t from-[#020817] via-transparent to-transparent z-10 pointer-events-none rounded-2xl"></div>
            <div className="rounded-xl overflow-hidden border border-white/5 bg-gray-900/50 aspect-video relative flex items-center justify-center">
              <div className="text-center z-20 hover:scale-110 transition-transform cursor-pointer">
                <div className="w-20 h-20 rounded-full bg-blue-500/20 flex items-center justify-center mx-auto mb-4 border border-blue-500/50 backdrop-blur-md">
                  <svg className="w-8 h-8 text-blue-400 ml-1" fill="currentColor" viewBox="0 0 20 20"><path d="M6.3 2.841A1.5 1.5 0 004 4.11v11.78a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z"></path></svg>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features / About */}
        <section id="about" className="py-24 relative max-w-7xl mx-auto px-6">
          <div className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="group relative p-[1px] rounded-3xl bg-gradient-to-b from-white/10 to-transparent hover:from-blue-500/50 transition-colors duration-500">
              <div className="h-full w-full bg-[#030b20] rounded-[23px] p-8">
                <h3 className="text-xl font-bold text-white mb-3">Pour les Patients</h3>
                <p className="text-gray-400 leading-relaxed text-sm">
                  Dossier médical unifié, prise de rendez-vous intelligente, et téléconsultation avec facilité via une interface intuitive.
                </p>
              </div>
            </div>
            
            <div className="group relative p-[1px] rounded-3xl bg-gradient-to-b from-white/10 to-transparent hover:from-indigo-500/50 transition-colors duration-500">
              <div className="h-full w-full bg-[#030b20] rounded-[23px] p-8">
                <h3 className="text-xl font-bold text-white mb-3">Pour les Médecins</h3>
                <p className="text-gray-400 leading-relaxed text-sm">
                  E-prescription sécurisée, gestion de file d'attente IA, et analytique clinique pour des diagnostics plus rapides et précis.
                </p>
              </div>
            </div>

            <div className="group relative p-[1px] rounded-3xl bg-gradient-to-b from-white/10 to-transparent hover:from-cyan-500/50 transition-colors duration-500">
              <div className="h-full w-full bg-[#030b20] rounded-[23px] p-8">
                <h3 className="text-xl font-bold text-white mb-3">Pour les Structures</h3>
                <p className="text-gray-400 leading-relaxed text-sm">
                  Interopérabilité HL7/FHIR, gestion des lits, pilotage administratif centralisé avec des tableaux de bord en temps réel.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#01040a] pt-12 pb-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center">
          <div className="flex items-center space-x-2 mb-4 md:mb-0 opacity-80">
            <span className="text-lg font-bold text-gray-300">GenidoChaYat</span>
          </div>
          <p className="text-gray-500 text-sm">
            © 2026 Plateforme Santé Numérique. Conçu pour le Maroc.
          </p>
        </div>
      </footer>
    </div>
  );
}
