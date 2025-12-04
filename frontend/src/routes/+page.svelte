<script>
  import { onMount } from 'svelte';
  import { fade, scale } from 'svelte/transition';

  // --- 1. VERİLER ---
  let name = "", surname = "", title = "", email = "", location = "", extension = "";
  let locationsList = [], jobTitlesList = [];
  
  // Seçilen lokasyonun detay verileri (Adres, Tel vb.)
  let selectedLocDetails = null;

  // UI State
  let showLogin = false;
  let isLoggedIn = false;
  let isLoading = false;
  let copied = false;

  // Auth Bilgileri
  let auth = { email: "", password: "", token: "" };

  // --- 2. FONKSİYONLAR ---

  // Türkçe Karakter Düzeltici (Mail için)
  const trToEn = (text) => {
    if(!text) return "";
    const map = { 'ç':'c', 'ğ':'g', 'ı':'i', 'i':'i', 'ö':'o', 'ş':'s', 'ü':'u', 'Ç':'c', 'Ğ':'g', 'İ':'i', 'Ö':'o', 'Ş':'s', 'Ü':'u', ' ':'' };
    return text.split('').map(c => map[c] || c).join('').toLowerCase();
  };

  // Login İşlemi
  async function handleLogin() {
    if(!auth.email || !auth.password) return alert("Lütfen bilgileri giriniz.");
    try {
      const res = await fetch('http://localhost:1337/api/auth/local', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ identifier: auth.email, password: auth.password })
      });
      const data = await res.json();
      
      if(data.jwt) {
        auth.token = data.jwt;
        isLoggedIn = true;
        showLogin = false;
        localStorage.setItem('strapi_jwt', data.jwt);
        // Giriş başarılıysa hemen verileri çek
        fetchUserInfo();
      } else {
        alert("Giriş bilgileri hatalı.");
      }
    } catch(e) { alert("Sunucu hatası."); }
  }

  // --- KRİTİK DÜZELTME: VERİ ÇEKME ---
  async function fetchUserInfo() {
    isLoading = true;
    try {
      // 1. Kimim ben? (ID öğren)
      const meRes = await fetch('http://localhost:1337/api/users/me', { 
        headers: { Authorization: `Bearer ${auth.token}` } 
      });
      const meData = await meRes.json();

      // 2. Detayları Çek (populate=*)
      const fullRes = await fetch(`http://localhost:1337/api/users/${meData.id}?populate=*`, { 
        headers: { Authorization: `Bearer ${auth.token}` } 
      });
      const user = await fullRes.json();

      // FORM DOLDURMA
      name = user.name || "";
      surname = user.surname || "";
      extension = user.extension || "";

      // UNVAN SORUNU ÇÖZÜMÜ:
      // Listeden ID aramak yerine, gelen objeyi direkt kullanıyoruz.
      // Strapi bazen "jobTitle", bazen "job_title" döner.
      const jObj = user.jobTitle || user.job_title;
      if (jObj) {
        // Eğer veritabanında TR ve EN ayrıysa birleştir, yoksa title alanını al
        title = (jObj.titleTR && jObj.titleEN) 
                ? `${jObj.titleTR} / ${jObj.titleEN}` 
                : (jObj.title || ""); 
      }

      // LOKASYON:
      const lObj = user.location;
      if (lObj) {
        location = lObj.title; // Selectbox'ı tetikler
      }

    } catch(e) {
      console.error(e);
      alert("Veri çekilemedi. Lütfen tekrar giriş yapın.");
      handleLogout();
    } finally {
      isLoading = false;
    }
  }

  function handleLogout() {
    auth.token = ""; isLoggedIn = false;
    localStorage.removeItem('strapi_jwt');
    name=""; surname=""; title=""; email=""; location=""; extension="";
  }

  function copySignature() {
    const el = document.getElementById('signature-html');
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel.removeAllRanges(); sel.addRange(range);
    document.execCommand('copy');
    sel.removeAllRanges();
    copied = true; setTimeout(() => copied = false, 2000);
  }

  // Başlangıç
  onMount(async () => {
    // Listeleri Çek
    try {
       const [l, t] = await Promise.all([
         fetch('http://localhost:1337/api/locations').then(r=>r.json()),
         fetch('http://localhost:1337/api/job-titles').then(r=>r.json())
       ]);
       locationsList = l.data || [];
       jobTitlesList = t.data || [];
    } catch(e) {}

    // Oturum Kontrol
    const token = localStorage.getItem('strapi_jwt');
    if(token) { auth.token = token; isLoggedIn = true; }
  });

  // Reaktif İşlemler (Otomatik Hesaplama)
  $: if(name || surname) email = `${trToEn(name)}.${trToEn(surname)}@yee.org.tr`;
  $: selectedLocDetails = location ? locationsList.find(l => l.title === location) : null;

  // --- TASARIM DEĞİŞKENLERİ ---
  const glassCard = "bg-white/10 backdrop-blur-[50px] border border-white/20 rounded-[30px] shadow-2xl overflow-hidden";
  const inputStyle = "w-full bg-black/10 border border-white/5 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:bg-black/20 focus:border-white/20 transition-all text-sm";
  const labelStyle = "text-[10px] font-bold text-white/40 uppercase tracking-widest mb-1 block ml-1";
</script>

<!-- SAYFA YAPISI -->
<div class="min-h-screen w-full bg-black font-sans text-white flex items-center justify-center p-6 relative overflow-hidden">
  
  <!-- ARKA PLAN (Apple Style Mesh) -->
  <div class="fixed inset-0 pointer-events-none">
    <div class="absolute top-0 left-0 w-[500px] h-[500px] bg-blue-900/40 rounded-full blur-[128px]"></div>
    <div class="absolute bottom-0 right-0 w-[500px] h-[500px] bg-cyan-900/30 rounded-full blur-[128px]"></div>
    <img src="https://grainy-gradients.vercel.app/noise.svg" class="opacity-20 fixed inset-0 w-full h-full object-cover" alt="noise">
  </div>

  <!-- HEADER -->
  <div class="absolute top-8 left-8 flex items-center gap-3 z-50">
    <div class="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center font-bold text-cyan-400 shadow-lg">YEE</div>
    <div>
        <h1 class="text-sm font-bold text-white">İmza Paneli</h1>
        <p class="text-[10px] text-white/50">Kurumsal Kimlik v3.0</p>
    </div>
  </div>

  <div class="absolute top-8 right-8 z-50">
      {#if isLoggedIn}
        <button on:click={handleLogout} class="text-xs text-red-400 hover:text-white transition-colors font-medium">Çıkış Yap</button>
      {:else}
        <button on:click={() => showLogin = true} class="bg-white text-black px-5 py-2 rounded-full text-xs font-bold hover:scale-105 transition-transform">Personel Girişi</button>
      {/if}
  </div>

  <!-- ANA KART (GLASSMOPHISM) -->
  <div class="{glassCard} w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 relative z-10">
    
    <!-- SOL: FORM (4 Kolon) -->
    <div class="lg:col-span-4 p-8 border-r border-white/10 bg-white/[0.02]">
        <div class="flex justify-between items-center mb-6">
            <h2 class="text-lg font-medium text-white">Bilgiler</h2>
            {#if isLoggedIn}
                <button on:click={fetchUserInfo} class="text-[10px] bg-cyan-500/20 text-cyan-300 px-3 py-1 rounded-full hover:bg-cyan-500/40 transition-colors">
                    {isLoading ? '...' : '↻ Otomatik Doldur'}
                </button>
            {/if}
        </div>

        <div class="space-y-4">
            <div class="grid grid-cols-2 gap-3">
                <div><label class={labelStyle}>Ad</label><input bind:value={name} class={inputStyle} placeholder="Ad"></div>
                <div><label class={labelStyle}>Soyad</label><input bind:value={surname} class={inputStyle} placeholder="Soyad"></div>
            </div>
            
            <div>
                <label class={labelStyle}>Unvan</label>
                <!-- DİKKAT: Unvanı hem seçebilir hem elle düzeltebilir -->
                <div class="relative">
                    <select bind:value={title} class="{inputStyle} appearance-none cursor-pointer text-white">
                        <option value="" class="bg-gray-900 text-gray-400">Listeden Seçin...</option>
                        {#each jobTitlesList as j}
                            <option value="{j.titleTR} / {j.titleEN}" class="bg-gray-900">{j.titleTR} / {j.titleEN}</option>
                        {/each}
                    </select>
                    <div class="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 text-[10px] pointer-events-none">▼</div>
                </div>
            </div>

            <div><label class={labelStyle}>E-Posta</label><input bind:value={email} class={inputStyle}></div>

            <div>
                <label class={labelStyle}>Lokasyon</label>
                <div class="relative">
                    <select bind:value={location} class="{inputStyle} appearance-none cursor-pointer">
                        <option value="" class="bg-gray-900 text-gray-400">Seçiniz...</option>
                        {#each locationsList as l}
                            <option value={l.title} class="bg-gray-900">{l.title}</option>
                        {/each}
                    </select>
                    <div class="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 text-[10px] pointer-events-none">▼</div>
                </div>
            </div>

            <div><label class={labelStyle}>Dahili No</label><input bind:value={extension} class={inputStyle} placeholder="1234"></div>
        </div>
    </div>

    <!-- SAĞ: ÖNİZLEME (8 Kolon) -->
    <div class="lg:col-span-8 bg-white relative flex flex-col items-center justify-center p-10">
        <!-- Kağıt Efekti -->
        <div class="w-full max-w-xl">
            <div class="flex items-center gap-2 mb-4 opacity-30">
                <div class="w-2 h-2 rounded-full bg-black"></div>
                <span class="text-[10px] uppercase font-bold tracking-widest text-black">Canlı Önizleme (Outlook)</span>
            </div>

            <!-- İMZA ALANI -->
            <div id="signature-html" class="border border-gray-100 p-8 rounded-xl bg-white shadow-sm">
                <table cellpadding="0" cellspacing="0" border="0" style="font-family: Arial, sans-serif; color: #333; line-height: 1.4; width: 100%;">
                    <tbody>
                        <tr>
                            <td valign="top" style="padding-right: 20px; width: 120px;">
                                <img src="/logo.png" width="110" style="display: block;" alt="YEE Logo">
                            </td>
                            <td valign="top" style="border-left: 2px solid #0891b2; width: 0;"></td>
                            <td valign="top" style="padding-left: 20px;">
                                <div style="font-size: 18px; font-weight: 700; color: #155e75; margin-bottom: 2px;">
                                    {name || 'Ad'} <span style="text-transform: uppercase;">{surname || 'Soyad'}</span>
                                </div>
                                <div style="font-size: 14px; color: #64748b; font-style: italic; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 1px solid #e2e8f0; display: inline-block;">
                                    {title || 'Unvan'}
                                </div>
                                <div style="font-size: 12px; color: #334155;">
                                    <div style="margin-bottom: 4px;">
                                        <span style="color: #0891b2; font-weight: 700;">A:</span> 
                                        {selectedLocDetails ? selectedLocDetails.adress : 'Adres...'} 
                                        {#if selectedLocDetails?.mapLink}&nbsp;<a href={selectedLocDetails.mapLink} style="text-decoration:none">📍</a>{/if}
                                    </div>
                                    <div style="margin-bottom: 4px;">
                                        <span style="color: #0891b2; font-weight: 700;">T:</span> 
                                        {selectedLocDetails ? selectedLocDetails.fixedPhone : '...'} 
                                        {#if extension} / {extension} {/if}
                                        {#if selectedLocDetails?.fax} | <b>F:</b> {selectedLocDetails.fax}{/if}
                                    </div>
                                    <div style="margin-bottom: 10px;">
                                        <span style="color: #0891b2; font-weight: 700;">E:</span> <a href="mailto:{email}" style="color:#333;text-decoration:none">{email}</a>
                                        &nbsp;|&nbsp;
                                        <span style="color: #0891b2; font-weight: 700;">W:</span> <a href="https://yee.org.tr" style="color:#333;text-decoration:none">yee.org.tr</a>
                                    </div>
                                    <!-- Sosyal Medya -->
                                    <div style="border-top: 1px solid #f1f5f9; padding-top: 8px;">
                                        <a href="https://facebook.com/yeeorgtr" style="text-decoration:none;margin-right:10px"><img src="https://cdn-icons-png.flaticon.com/32/145/145802.png" width="16" alt="fb"></a>
                                        <a href="https://twitter.com/yeeorgtr" style="text-decoration:none;margin-right:10px"><img src="https://cdn-icons-png.flaticon.com/32/5969/5969020.png" width="16" alt="tw"></a>
                                        <a href="https://instagram.com/yeeorgtr" style="text-decoration:none;margin-right:10px"><img src="https://cdn-icons-png.flaticon.com/32/3955/3955024.png" width="16" alt="ig"></a>
                                        <a href="https://youtube.com/user/yunusemreenstitusu" style="text-decoration:none"><img src="https://cdn-icons-png.flaticon.com/32/1384/1384060.png" width="16" alt="yt"></a>
                                    </div>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <!-- BUTON -->
            <button on:click={copySignature} class="mt-6 w-full py-4 bg-slate-900 text-white font-bold rounded-xl shadow-lg hover:bg-black transition-all flex items-center justify-center gap-2">
                {#if copied}
                    <span class="text-green-400">✓ KOPYALANDI!</span>
                {:else}
                    <span>İMZAYI KOPYALA</span>
                {/if}
            </button>
        </div>
    </div>
  </div>

  <!-- LOGIN MODAL (Minimalist) -->
  {#if showLogin}
    <div transition:fade class="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
        <div class="bg-[#1a1a1a] border border-white/10 p-8 rounded-3xl w-full max-w-sm relative shadow-2xl">
            <button on:click={() => showLogin = false} class="absolute top-4 right-4 text-white/30 hover:text-white">✕</button>
            <h3 class="text-xl font-bold text-white mb-6 text-center">Giriş Yap</h3>
            <input type="text" bind:value={auth.email} class="{inputStyle} mb-3" placeholder="Kullanıcı Adı">
            <input type="password" bind:value={auth.password} class="{inputStyle} mb-4" placeholder="Şifre">
            <button on:click={handleLogin} class="w-full py-3 bg-white text-black font-bold rounded-xl hover:scale-105 transition-transform">DEVAM ET</button>
        </div>
    </div>
  {/if}

</div>