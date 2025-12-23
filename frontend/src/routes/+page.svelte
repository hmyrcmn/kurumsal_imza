<script>
  import { onMount } from 'svelte';
  import { fade, slide, scale } from 'svelte/transition';
  import { enhance } from '$app/forms';

  export let form; // Serverdan gelen cevabı tutar

  // --- 1. AYARLAR & API (ARTIK DİNAMİK) ---
  const API_URL = "http://localhost:1337"; 

  // Varsayılan Ayarlar (API yanıt verene kadar sistemin çalışması için)
  let config = {
      emailDomain: "yee.gov.tr",
      mapIcon: "https://cdn-icons-png.flaticon.com/512/684/684908.png",
      mainLogo: "https://iili.io/fE63Y8u.png",
      social: {
          web: "www.yee.org.tr",
          facebook: "https://www.facebook.com/yeeorgtr",
          twitter: "https://twitter.com/yeeorgtr",
          instagram: "https://www.instagram.com/yeeorgtr",
          youtube: "https://www.youtube.com/user/yeeorgtr",
          flickr: "https://www.flickr.com/photos/yeeorgtr/albums/"
      },
icons: {
  youtube: "https://iili.io/fEHGyep.png",
  facebook: "https://iili.io/fEHGp7R.png",
  instagram: "https://iili.io/fEHM9mN.png",
  flickr: "https://iili.io/fEHMJII.png",
  twitter: "https://iili.io/fEHMFBn.png"
}

,

      triggerKeywords: [
        "Danışman", "Büro Personeli", "Uzman", "Koordinatör", 
        "Okutman", "YETKM", "Asistan"
      ],
      defaultUnits: [
        "Destek Hizmetleri ve Bilişim Dairesi Başkanlığı",
        "Eğitim Dairesi Başkanlığı",
        "İnsan Kaynakları Dairesi Başkanlığı",
        "Kültürel Tanıtım ve Projeler Dairesi Başkanlığı",
        "Strateji Geliştirme Dairesi Başkanlığı",
        "Özel Kalem Müdürlüğü"
      ]
  };

  // --- 2. STATE ---
  let name = "";
  let surname = "";
  let emailPrefix = ""; 
  let extension = "1234";
  
  let jobTitlesList = []; 
  let unitsList = [...config.defaultUnits]; 
  let locationsList = [];

  let selectedTitleId = "";
  let customTitleInput = "";
  let selectedUnitName = "";
  let locationId = ""; 
  let addressText = "";
  let phoneText = "";
  let faxText = "";

  let isEmailEdited = false;
  let showLogin = false;
  let isLoggedIn = false;
  let isLoading = false;
  let copied = false;
  let auth = { email: "", password: "", token: "" };
  
  let showNotification = false;
  let notificationMessage = "";
  let notificationType = "success";

  // --- 3. MANTIK VE HESAPLAMALAR ---
  $: selectedTitleObj = jobTitlesList.find(j => j.id == selectedTitleId);
  
  $: displayTitle = (selectedTitleId === 'other') 
      ? customTitleInput 
      : (selectedTitleObj ? `${selectedTitleObj.titleTR}${selectedTitleObj.titleEN ? ' / ' + selectedTitleObj.titleEN : ''}` : "");

  // DİNAMİK TETİKLEYİCİ: Artık config.triggerKeywords üzerinden kontrol ediyoruz.
  $: showUnitSelect = (selectedTitleId === 'other') || (selectedTitleObj && config.triggerKeywords.some(k => selectedTitleObj?.titleTR?.includes(k.trim()))); // DÜZELTİLDİ: Optional chaining

  $: if (!showUnitSelect && selectedTitleId !== 'other') {
      selectedUnitName = "";
  }

  // --- SENİN KURALLARIN: FORMATLAMA FONKSİYONLARI ---
  const formatNameStandard = (str) => {
    if (!str) return '';
    return str
      .toLocaleLowerCase('tr-TR')
      .split(' ')
      .map(word => word.charAt(0).toLocaleUpperCase('tr-TR') + word.slice(1))
      .join(' ')
      .trim();
  };

  const formatSurnameStandard = (str) => {
    if (!str) return '';
    return str.toLocaleUpperCase('tr-TR').trim();
  };

  $: formattedName = formatNameStandard(name);
  $: formattedSurname = formatSurnameStandard(surname);

  // --- SENİN KURALLARIN: E-POSTA MANTIĞI ---
  const trToEn = (t) => t?.replace(/ğ/g,"g").replace(/Ğ/g,"G").replace(/ü/g,"u").replace(/Ü/g,"U").replace(/ş/g,"s").replace(/Ş/g,"S").replace(/ı/g,"i").replace(/İ/g,"i").replace(/ö/g,"o").replace(/Ö/g,"O").replace(/ç/g,"c").replace(/Ç/g,"C").replace(/\s+/g,"").toLowerCase() || "";

  $: if (emailPrefix) {
      emailPrefix = emailPrefix.replace(/@/g, '').toLowerCase();
  }

  $: if (name && surname && !isEmailEdited) {
    const cleanName = trToEn(formattedName).toLowerCase().replace(/\s+/g, '');
    const cleanSurname = trToEn(formattedSurname).toLowerCase().replace(/\s+/g, '');
    emailPrefix = `${cleanName}.${cleanSurname}`.replace(/\.{2,}/g, '.');
  }

  // DİNAMİK DOMAIN: config.emailDomain kullanıyoruz
  $: email = `${emailPrefix}@${config.emailDomain}`;

  // Form validasyonu
  $: formIsComplete = Boolean(
    name.trim() && surname.trim() && emailPrefix.trim() && displayTitle.trim() && phoneText.trim() && locationId &&
    (!showUnitSelect || (showUnitSelect && selectedUnitName.trim()))
  );

  function handleLocationChange() {
    const loc = locationsList.find(l => l.id == locationId);
    if (loc) {
      addressText = loc.adress || "";
      phoneText = loc.fixedPhone || "";
      faxText = loc.fax || "";
    }
  }

  $: mapsUrl = addressText ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressText)}` : '#';

  // --- 4. API & DATA İŞLEMLERİ ---
  const normalize = (data) => {
    if (!data) return null;
    if (Array.isArray(data)) return data.map(normalize);
    if (data.attributes) return { id: data.id, ...data.attributes, ...normalize(data.attributes) };
    return data;
  };

  function showNotificationMessage(message, type = "success") {
    notificationMessage = message;
    notificationType = type;
    showNotification = true;
    setTimeout(() => showNotification = false, 3000);
  }

  // *** DÜZELTİLDİ: STRAPI'DEN AYARLARI ÇEKEN FONKSİYON ***
  async function fetchGlobalSettings() {
    try {
        // DÜZELTİLDİ: Endpoint ismi
        const res = await fetch(`${API_URL}/api/signature-settings`);
        const json = await res.json();
        
        if (json.data && json.data.attributes) {
            const attrs = json.data.attributes;
            
            // Config objesini API verisiyle güncelle
            config = {
                emailDomain: attrs.emailDomain || config.emailDomain,
                mapIcon: attrs.mapIconUrl || config.mapIcon,
                mainLogo: attrs.mainLogoUrl || config.mainLogo,
                social: {
                    web: attrs.webUrl || config.social.web,
                    facebook: attrs.facebookUrl || config.social.facebook,
                    twitter: attrs.twitterUrl || config.social.twitter,
                    instagram: attrs.instagramUrl || config.social.instagram,
                    youtube: attrs.youtubeUrl || config.social.youtube,
                    flickr: attrs.flickrUrl || config.social.flickr
                },
              icons: {
				youtube:   "https://i.ibb.co/xqHrQF9j/youtube-removebg-preview.png",
				facebook:  "https://i.ibb.co/JZXGTQw/facebook-removebg-preview.png",
				instagram: "https://i.ibb.co/q2t8DFj/instagram-removebg-preview.png",
				flickr:    "https://i.ibb.co/cKqVQSJD/flickr-removebg-preview.png",
				twitter:   "https://i.ibb.co/DPjGpkPR/twitter-removebg-preview.png"
				},
                // Virgülle ayrılmış string gelirse array'e çevir
                triggerKeywords: attrs.triggerKeywords ? attrs.triggerKeywords.split(',').map(k => k.trim()) : config.triggerKeywords,
                defaultUnits: attrs.defaultUnits || config.defaultUnits
            }
            
            // Birim listesini API'den gelenle güncelle
            if (config.defaultUnits && config.defaultUnits.length > 0) {
                 unitsList = [...config.defaultUnits];
            }
        }
    } catch (e) {
        console.error("Ayarlar çekilemedi, varsayılanlar kullanılıyor.", e);
    }
  }

  function findMatchingUnit(apiUnit, uList) {
    if (!apiUnit) return null;
    let unitNameFromApi = '';
    if (typeof apiUnit === 'object') {
        unitNameFromApi = apiUnit.name || apiUnit.title || apiUnit.unitName || apiUnit.birimAdi || '';
        if (!unitNameFromApi && apiUnit.attributes) unitNameFromApi = apiUnit.attributes.name || '';
        if (!unitNameFromApi && apiUnit.data && apiUnit.data.attributes) unitNameFromApi = apiUnit.data.attributes.name || '';
    } else {
        unitNameFromApi = apiUnit;
    }
    if (!unitNameFromApi) return null;
    const foundUnit = uList.find(unit => unit.toLowerCase().trim() === unitNameFromApi.toLowerCase().trim());
    return foundUnit || null;
  }

  async function handleLogin() {
    if(!auth.email || !auth.password) { showNotificationMessage("Lütfen bilgilerinizi giriniz.", "error"); return; }
    isLoading = true;
    try {
      const res = await fetch(`${API_URL}/api/auth/local`, {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ identifier: auth.email, password: auth.password })
      });
      const data = await res.json();
      if(data.jwt) {
        auth.token = data.jwt; isLoggedIn = true; showLogin = false;
        localStorage.setItem('strapi_jwt', data.jwt);
        showNotificationMessage("Başarıyla giriş yapıldı!", "success");
        await fetchUserInfo();
      } else { showNotificationMessage("Giriş başarısız.", "error"); }
    } catch(e) { showNotificationMessage("Sunucu hatası.", "error"); } finally { isLoading = false; }
  }

  async function fetchUserInfo() {
    if (!auth.token) { showLogin = true; return; }
    isLoading = true;
    try {
      const meRes = await fetch(`${API_URL}/api/users/me`, { headers: { Authorization: `Bearer ${auth.token}` } });
      if (!meRes.ok) throw new Error("API hatası");
      const meData = await meRes.json();
      
      const fullRes = await fetch(`${API_URL}/api/users/${meData.id}?populate=*`, { headers: { Authorization: `Bearer ${auth.token}` } });
      let user = await fullRes.json();
      
      name = formatNameStandard(user.name || "");
      surname = formatSurnameStandard(user.surname || "");
      extension = user.extension || "";
      if(user.email) { emailPrefix = user.email.split('@')[0]; isEmailEdited = true; }

      if(user.job_title || user.jobTitle) {
         const uJob = user.job_title || user.jobTitle;
         const found = jobTitlesList.find(j => j.id === uJob.id || j.titleTR === uJob.titleTR);
         if(found) selectedTitleId = found.id;
         else { selectedTitleId = "other"; customTitleInput = uJob.titleTR || uJob.title || ""; }
      }

      if(user.unit) {
        const matchedUnit = findMatchingUnit(user.unit, unitsList);
        if (matchedUnit) {
            selectedUnitName = matchedUnit;
        } else {
            let uName = '';
            if (typeof user.unit === 'object') {
                uName = user.unit.name || user.unit.title || JSON.stringify(user.unit);
            } else {
                uName = user.unit;
            }
            if (uName && !unitsList.includes(uName)) {
                unitsList.push(uName);
            }
            selectedUnitName = uName;
        }
      }
      
      if(user.location) {
         const uLocTitle = user.location.title;
         const foundLoc = locationsList.find(l => l.title === uLocTitle);
         if(foundLoc) { locationId = foundLoc.id; handleLocationChange(); }
      }
      showNotificationMessage("Bilgileriniz getirildi!", "success");
    } catch(e) { 
      if(e.message.includes("Forbidden")) { handleLogout(); } 
      else { showNotificationMessage("Bilgi alma hatası.", "error"); }
    } finally { isLoading = false; }
  }

  function handleGetUserInfo() { isLoggedIn ? fetchUserInfo() : (showLogin = true, showNotificationMessage("Lütfen giriş yapın.", "info")); }

  function handleLogout() {
    auth.token = ""; isLoggedIn = false; localStorage.removeItem('strapi_jwt');
    name = ""; surname = ""; emailPrefix = ""; selectedTitleId = ""; selectedUnitName = ""; addressText = "";
    showNotificationMessage("Çıkış yapıldı.", "info");
  }

  // --- SERVER LDAP RESPONSE (SENİN KURALLARIN) ---
  $: if (form?.success && form?.isLdap) {
      const u = form.ldapUser;
      name = formatNameStandard(u.name);
      surname = formatSurnameStandard(u.surname);
      
      if (u.email.includes('@')) {
          emailPrefix = u.email.split('@')[0];
      } else {
          emailPrefix = u.email;
      }
      isEmailEdited = true;

      if (u.title) {
          const foundTitle = jobTitlesList.find(j => j.titleTR.toLowerCase() === u.title.toLowerCase());
          if (foundTitle) {
              selectedTitleId = foundTitle.id;
          } else {
              selectedTitleId = 'other';
              customTitleInput = u.title;
          }
      }

      if (u.unit) {
          if (!unitsList.includes(u.unit)) {
              unitsList = [...unitsList, u.unit];
          }
          selectedUnitName = u.unit;
      }

      if (u.phone) phoneText = u.phone;

      showLogin = false;
      showNotificationMessage("✓ Bilgiler Kurumsal LDAP ile getirildi!", "success");
  }

  $: if (form?.ldapError) {
      showNotificationMessage(form.ldapError, "error");
      isLoading = false;
  }

  // --- DÜZELTİLDİ: KOPYALAMA FONKSİYONU (DİNAMİK VERİLERLE) ---
// --- PREVIEW ÖNİZLEME İLE AYNI RENDER EDİLEN İMZA ---
// --- Segoe UI + pt-px hybrid, div yapısı ile preview eşleşti ---
async function copySignature() {
    const color = "#0891b2"; 
    const webLink = config.social.web.startsWith('http') ? config.social.web : 'https://' + config.social.web;
    
    // Harita linki oluştur
    let mapsUrlGenerated = '';
    if (addressText) {
        const addressParts = addressText.split('\n');
        if (addressParts.length >= 1) {
            const fullAddress = addressParts.join(' ');
            mapsUrlGenerated = `https://maps.google.com?q=${encodeURIComponent(fullAddress)}`;
        }
    }
    
    // Outlook için özel CSS
    const outlookCSS = `
        <!--[if gte mso 9]>
        <style>
            table, td, div, p, span, a {
                font-family: Arial, sans-serif !important;
            }
            table.MsoNormalTable {
                mso-style-name: "Normal Tablo";
                mso-tstyle-rowband-size:0;
                mso-tstyle-colband-size:0;
                mso-style-noshow:yes;
                mso-style-parent:"";
                mso-padding-alt:0cm 5.4pt 0cm 5.4pt;
                mso-para-margin:0cm;
                mso-para-margin-bottom:.0001pt;
                mso-pagination:widow-orphan;
                font-size:10.0pt;
                font-family:"Arial",sans-serif;
            }
            span.EmailStyle {
                mso-style-type:personal-compose;
                font-family:Arial, sans-serif;
                color:windowtext;
            }
        </style>
        <![endif]-->
    `;
    
    const signatureHTML = `<html>
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
        <meta name="format-detection" content="telephone=no">
        
        <style type="text/css">
            /* Tüm elementler için temel ayarlar */
            * {
                margin: 0;
                padding: 0;
                -webkit-text-size-adjust: 100%;
                -ms-text-size-adjust: 100%;
                text-size-adjust: 100%;
            }
            
            /* Outlook için font aileleri */
            body, table, td, div, p, a, span {
                font-family: Arial, Helvetica, sans-serif !important;
                mso-line-height-rule: exactly;
                line-height: 1;
            }
            
            body {
                margin: 0;
                padding: 0;
                -webkit-font-smoothing: antialiased;
                -moz-osx-font-smoothing: grayscale;
            }
            
            table {
                border-collapse: collapse;
                mso-table-lspace: 0pt;
                mso-table-rspace: 0pt;
            }
            
            td {
                mso-line-height-rule: exactly;
                mso-padding-alt: 0;
                mso-margin-alt: 0;
            }
            
            img {
                border: 0;
                line-height: 100%;
                outline: none;
                text-decoration: none;
                -ms-interpolation-mode: bicubic;
                display: block;
            }
            
            a {
                text-decoration: none;
                color: ${color};
                mso-line-height-rule: exactly;
            }
            
            a:visited {
                color: ${color};
            }
            
            a:hover {
                color: ${color};
            }
            
            /* Outlook 2016 yanıt/iletme sorunları için */
            .MsoNormal {
                margin: 0 !important;
                padding: 0 !important;
                mso-line-height-rule: exactly !important;
                line-height: 1 !important;
            }
            
            /* Font büyüklüklerini sabitle */
            .font-fix {
                font-size: 11px !important;
                font-family: Arial, sans-serif !important;
                mso-line-height-rule: exactly !important;
            }
            
            /* Outlook'ta font küçülmesini engelle */
            .OutlookFontFix {
                mso-style-parent: "";
                mso-padding-alt: 0cm;
                mso-para-margin: 0cm;
                mso-para-margin-bottom: .0001pt;
                mso-pagination: widow-orphan;
                font-size: 11.0pt;
                font-family: "Arial", sans-serif;
                mso-fareast-font-family: "Times New Roman";
                mso-bidi-font-family: "Times New Roman";
            }
        </style>
        
        ${outlookCSS}
    </head>
    
    <body style="margin:0; padding:0; font-family:Arial, Helvetica, sans-serif; font-size:11px; color:#000000; background:transparent;">
        <!--[if mso]>
        <style type="text/css">
            body, table, td, .mso-text {
                font-family: Arial, sans-serif !important;
                font-size: 11px !important;
            }
            .mso-text {
                mso-line-height-rule: exactly;
                line-height: 1.2 !important;
            }
            .mso-table {
                mso-table-lspace: 0pt;
                mso-table-rspace: 0pt;
            }
        </style>
        <![endif]-->
        
        <div style="font-size:11px; font-family:Arial, sans-serif; mso-line-height-rule: exactly; color:#000000;">
            <table cellpadding="0" cellspacing="0" border="0" width="480" style="border-collapse: collapse; mso-table-lspace:0pt; mso-table-rspace:0pt;">
                <tbody>
                    <tr>
                        <td width="100" height="130" valign="middle" align="center" style="border-right:2px solid ${color}; padding:0; mso-padding-alt:0;">
                            <a href="${webLink}" target="_blank" style="text-decoration:none; display:block;">
                                <img src="${config.mainLogo}" width="92" height="130" alt="Logo" style="display:block; border:0; margin:0 auto;"/>
                            </a>
                        </td>
                        <td width="10" style="padding:0;"></td>
                        <td width="370" valign="top" style="padding:0; mso-padding-alt:0;">
                            <table cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse: collapse; mso-table-lspace:0pt; mso-table-rspace:0pt;">
                                <tbody>
                                    <tr>
                                        <td style="font-family:Arial, sans-serif; font-size:11pt; font-weight:bold; color:#164e63; line-height:13pt; padding:0 0 3pt 0; mso-line-height-rule: exactly;">
                                            <span style="font-family:Arial, sans-serif; font-weight:bold; font-size:11pt;">${formattedName || 'Ad'}</span>&nbsp;
                                            <span style="font-family:Arial, sans-serif; text-transform:uppercase; font-weight:bold; font-size:11pt;">${formattedSurname || 'SOYAD'}</span>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="font-family:Arial, sans-serif; font-size:9pt; font-weight:bold; color:${color}; line-height:11pt; padding:0 0 3pt 0; mso-line-height-rule: exactly;">
                                            <span style="font-family:Arial, sans-serif; font-weight:bold; font-size:9pt;">${displayTitle || 'Unvan'}</span>
                                        </td>
                                    </tr>
                                    ${selectedUnitName ? `<tr>
                                        <td style="font-family:Arial, sans-serif; font-size:8pt; font-weight:bold; color:#334155; line-height:10pt; padding:0 0 5pt 0; mso-line-height-rule: exactly;">
                                            <span style="font-family:Arial, sans-serif; font-weight:bold; font-size:8pt;">${selectedUnitName}</span>
                                        </td>
                                    </tr>` : ''}
                                    <tr>
                                        <td style="border-top:1px solid #e2e8f0; height:1px; padding:0 0 4pt 0; font-size:1pt; line-height:1pt;"></td>
                                    </tr>
                                    <tr>
                                        <td style="font-family:Arial, sans-serif; font-size:9pt; color:#334155; line-height:9pt; padding:0 0 2pt 0; mso-line-height-rule: exactly;">
                                            <span style="font-family:Arial, sans-serif; color:${color}; font-weight:bold; font-size:7pt;">Adres:</span>&nbsp;
                                            <span style="font-family:Arial, sans-serif; font-size:7pt;">${addressText ? addressText.split('\n')[0] : 'Adres'}</span>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="font-family:Arial, sans-serif; font-size:9pt; color:#334155; line-height:9pt; padding:0 0 4pt 0; mso-line-height-rule: exactly;">
                                            <span style="font-family:Arial, sans-serif; font-size:7pt;">
                                                ${addressText ? addressText.split('\n')[1] : ''}
                                                ${mapsUrlGenerated ? `<a href="${mapsUrlGenerated}" target="_blank" style="text-decoration:none; color:inherit;">
                                                    <img src="${config.mapIcon}" width="8" height="8" alt="Maps" style="display:inline-block; border:0; margin:0 0 0 2pt; padding:0; vertical-align:middle;"/>
                                                </a>` : ''}
                                            </span>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="font-family:Arial, sans-serif; font-size:9pt; color:#334155; line-height:9pt; padding:0 0 2pt 0; mso-line-height-rule: exactly;">
                                            <span style="font-family:Arial, sans-serif; font-size:7pt;">
                                                <span style="color:${color}; font-weight:bold;">Tel:</span>&nbsp;${phoneText || 'Tel'}${extension ? '&nbsp;/&nbsp;' + extension : ''}
                                                ${faxText ? `&nbsp;|&nbsp;<span style="color:${color}; font-weight:bold;">Faks:</span>&nbsp;${faxText}` : ''}
                                            </span>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="font-family:Arial, sans-serif; font-size:9pt; color:${color}; line-height:9pt; padding:0 0 2pt 0; mso-line-height-rule: exactly;">
                                            <span style="font-family:Arial, sans-serif; font-size:7pt;">
                                                <span style="color:${color}; font-weight:bold;">Web:</span>&nbsp;
                                                <a href="${webLink}" target="_blank" style="color:${color}; text-decoration:none; font-size:7pt;">${config.social.web}</a>
                                                &nbsp;|&nbsp;
                                                <span style="color:${color}; font-weight:bold;">E-Mail:</span>&nbsp;
                                                <a href="mailto:${email}" style="color:${color}; text-decoration:none; font-size:7pt;">${email}</a>
                                            </span>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding:0;">
                                            <table cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse; mso-table-lspace:0pt; mso-table-rspace:0pt;">
                                                <tbody>
                                                    <tr>
                                                        <td style="padding:0 2pt 0 0;">
                                                            <a href="${config.social.facebook}" target="_blank" style="text-decoration:none;">
                                                                <img src="${config.icons.facebook}" width="12" height="12" alt="FB" style="display:block; border:0;"/>
                                                            </a>
                                                        </td>
                                                        <td style="padding:0 2pt 0 0;">
                                                            <a href="${config.social.twitter}" target="_blank" style="text-decoration:none;">
                                                                <img src="${config.icons.twitter}" width="12" height="12" alt="TW" style="display:block; border:0;"/>
                                                            </a>
                                                        </td>
                                                        <td style="padding:0 2pt 0 0;">
                                                            <a href="${config.social.instagram}" target="_blank" style="text-decoration:none;">
                                                                <img src="${config.icons.instagram}" width="12" height="12" alt="IG" style="display:block; border:0;"/>
                                                            </a>
                                                        </td>
                                                        <td style="padding:0 2pt 0 0;">
                                                            <a href="${config.social.youtube}" target="_blank" style="text-decoration:none;">
                                                                <img src="${config.icons.youtube}" width="12" height="12" alt="YT" style="display:block; border:0;"/>
                                                            </a>
                                                        </td>
                                                        <td>
                                                            <a href="${config.social.flickr}" target="_blank" style="text-decoration:none;">
                                                                <img src="${config.icons.flickr}" width="12" height="12" alt="FL" style="display:block; border:0;"/>
                                                            </a>
                                                        </td>
                                                    </tr>
                                                </tbody>
                                            </table>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
        
        <!--[if mso]>
        <div style="display:none;">
            <table class="MsoNormalTable" cellpadding="0" cellspacing="0" border="0">
                <tr><td style="padding:0; font-family:Arial, sans-serif; font-size:11px;">&nbsp;</td></tr>
            </table>
        </div>
        <![endif]-->
    </body>
    </html>`;

    try {
        const blob = new Blob([signatureHTML], { type: "text/html" });
        const item = new ClipboardItem({ "text/html": blob });
        await navigator.clipboard.write([item]);
        showNotificationMessage("✓ İMZA KOPYALANDI - PREVIEW İLE AYNI!", "success");
    } catch (err) {
        console.error("Hata:", err);
        showNotificationMessage("Kopyalama hatası oluştu", "error");
    }
}
  // --- ON MOUNT ---
  onMount(async () => {
    try {
       // ÖNCE AYARLARI ÇEKİYORUZ (Config doluyor)
       await fetchGlobalSettings();

       const [locRes, jobRes] = await Promise.all([
          fetch(`${API_URL}/api/locations`).then(r => r.json()),
          fetch(`${API_URL}/api/job-titles`).then(r => r.json())
       ]);
       locationsList = normalize(locRes.data) || [];
       jobTitlesList = normalize(jobRes.data) || [];
       if(locationsList.length > 0) {
           locationId = locationsList[0].id;
           handleLocationChange();
       }
       setTimeout(() => {
         showNotificationMessage("İmza Oluşturucu hazır! Bilgiler Strapi'den çekildi.", "info");
       }, 1000);
    } catch(e) {
      console.error("Başlangıç verileri yüklenirken hata:", e);
      showNotificationMessage("Başlangıç verileri yüklenirken hata oluştu.", "error");
    }
    const token = localStorage.getItem('strapi_jwt');
    if(token) { 
      auth.token = token; 
      isLoggedIn = true; 
      fetchUserInfo();
    }
  });

  const glassCard = "bg-white/5 backdrop-blur-[40px] border border-white/10 rounded-xl lg:rounded-2xl shadow-xl overflow-hidden";
  const inputStyle = "w-full bg-black/10 border border-white/5 rounded-lg px-3 py-2.5 text-white placeholder-white/20 focus:outline-none focus:bg-black/20 focus:border-cyan-500/30 transition-all duration-300 text-xs lg:text-sm";
  const labelStyle = "text-[9px] lg:text-[10px] font-semibold text-cyan-400/70 uppercase tracking-widest mb-1.5 block";
  const buttonStyle = "bg-gradient-to-r from-cyan-600/90 to-blue-600/90 hover:from-cyan-500 hover:to-blue-500 text-white px-3.5 py-2 rounded-lg text-xs font-medium transition-all duration-300 shadow-lg hover:shadow-xl hover:-translate-y-0.5 border border-white/10";
</script>

<div
	class="min-h-screen w-full bg-gradient-to-br from-gray-900 via-black to-gray-900 font-sans text-white flex items-center justify-center p-2 lg:p-4 relative overflow-hidden"
>
	<!-- BACKGROUND EFFECTS -->
	<div class="fixed inset-0 pointer-events-none">
		<div
			class="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-cyan-500/20 to-transparent"
		></div>
		<div
			class="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-blue-500/20 to-transparent"
		></div>
		<div
			class="absolute inset-0 opacity-[0.02]"
			style="
      background-image: 
        linear-gradient(to right, #ffffff 1px, transparent 1px),
        linear-gradient(to bottom, #ffffff 1px, transparent 1px);
      background-size: 40px 40px;
    "
		></div>
		<div
			class="absolute top-1/4 left-1/4 w-64 h-64 bg-cyan-500/5 rounded-full blur-3xl animate-pulse-slow"
		></div>
		<div
			class="absolute bottom-1/4 right-1/4 w-64 h-64 bg-blue-500/5 rounded-full blur-3xl animate-pulse-slower"
		></div>
	</div>

	<!-- NOTIFICATION SYSTEM -->
	{#if showNotification}
		<div
			class="fixed top-4 left-1/2 transform -translate-x-1/2 z-[1000] w-full max-w-md px-4"
			in:slide={{ duration: 300, y: -20 }}
			out:fade={{ duration: 300 }}
		>
			<div
				class="
        {notificationType === 'success'
					? 'bg-gradient-to-r from-emerald-900/90 to-emerald-800/90 border-emerald-700/50'
					: notificationType === 'error'
						? 'bg-gradient-to-r from-rose-900/90 to-rose-800/90 border-rose-700/50'
						: 'bg-gradient-to-r from-slate-800/90 to-slate-700/90 border-slate-600/50'}
        backdrop-blur-xl border rounded-xl p-3 shadow-2xl
        flex items-center gap-3 animate-notification-in
      "
			>
				<div class="flex-shrink-0">
					{#if notificationType === 'success'}
						<div class="w-6 h-6 rounded-full bg-emerald-500/20 flex items-center justify-center">
							<span class="text-emerald-400 text-xs font-bold">✓</span>
						</div>
					{:else if notificationType === 'error'}
						<div class="w-6 h-6 rounded-full bg-rose-500/20 flex items-center justify-center">
							<span class="text-rose-400 text-xs font-bold">!</span>
						</div>
					{:else}
						<div class="w-6 h-6 rounded-full bg-slate-500/20 flex items-center justify-center">
							<span class="text-slate-400 text-xs font-bold">i</span>
						</div>
					{/if}
				</div>
				<div class="flex-1">
					<p class="text-xs font-medium">{notificationMessage}</p>
				</div>
				<button
					on:click={() => (showNotification = false)}
					class="flex-shrink-0 text-white/30 hover:text-white transition-colors"
				>
					X
				</button>
			</div>
		</div>
	{/if}

	<!-- HEADER -->
	<div
		class="absolute top-3 lg:top-4 left-0 right-0 px-3 lg:px-6 z-50 flex justify-between items-center"
	>
		<div class="flex items-center gap-2.5">
			<div
				class="w-8 h-8 lg:w-9 lg:h-9 rounded-lg bg-gradient-to-br from-cyan-900/20 to-blue-900/20 backdrop-blur-sm border border-white/5 flex items-center justify-center shadow-lg"
			>
				<img
					src={config.mainLogo}
					alt="Logo"
					class="h-5 lg:h-5.5 w-auto object-contain filter brightness-125"
				/>
			</div>
			<div>
				<h1 class="text-xs lg:text-sm font-light text-white tracking-wider">İMZA OLUŞTURUCU</h1>
				<p class="text-[8px] lg:text-[9px] text-cyan-400/60 font-light tracking-widest">
					YUNUS EMRE ENSTİTÜSÜ
				</p>
			</div>
		</div>

		<div class="flex items-center gap-2">
			{#if isLoggedIn}
				<div class="flex items-center gap-2">
					<div class="text-right hidden md:block">
						<div class="text-xs font-light text-white/90">
							{#if name || surname}
								{formattedName} {formattedSurname}
							{:else if auth.email}
								{auth.email.split('@')[0]}
							{/if}
						</div>
						<div class="text-[8px] text-cyan-400/50 font-light">OTURUM AÇIK</div>
					</div>

					<button
						on:click={handleLogout}
						class="group relative px-2.5 lg:px-3 py-1 lg:py-1.5 rounded-md bg-gradient-to-r from-rose-900/30 to-rose-800/30 hover:from-rose-800 hover:to-rose-700 border border-rose-700/30 hover:border-rose-600/50 text-rose-300 hover:text-white text-xs font-medium transition-all duration-300 flex items-center gap-1.5 shadow-lg hover:shadow-xl"
					>
						<span class="hidden sm:inline">Çıkış</span>
					</button>
				</div>
			{:else}
				<button
					on:click={() => (showLogin = true)}
					class="group relative px-2.5 lg:px-3 py-1 lg:py-1.5 rounded-md bg-gradient-to-r from-cyan-900/30 to-blue-900/30 hover:from-cyan-800 hover:to-blue-800 border border-cyan-700/30 hover:border-cyan-600/50 text-cyan-300 hover:text-white text-xs font-medium transition-all duration-300 flex items-center gap-1.5 shadow-lg hover:shadow-xl"
				>
					<span>Giriş</span>
				</button>
			{/if}
		</div>
	</div>

	<!-- MAIN CONTENT -->
	<div class="w-full max-w-6xl mt-16 lg:mt-20 px-2 lg:px-0">
		<div class="{glassCard} w-full grid grid-cols-1 lg:grid-cols-12">
			<!-- LEFT: FORM PANEL -->
			<div
				class="lg:col-span-5 py-2 px-3 lg:py-4 lg:px-6 border-r border-white/5 bg-gradient-to-b from-white/5 to-transparent"
			>
				<div class="mb-4 lg:mb-6 flex justify-between items-center">
					<div>
						<h2
							class="text-sm lg:text-base font-light text-white tracking-wider mb-1 flex items-center gap-1.5"
						>
							<span class="w-1.5 h-4 bg-gradient-to-b from-cyan-500 to-blue-500 rounded-full"
							></span>
							BİLGİLERİ DÜZENLE
						</h2>
						<p class="text-[10px] text-white/40 font-light">
							Form alanlarını doldurun veya otomatik getirin
						</p>
					</div>

					<button
						on:click={handleGetUserInfo}
						class="{buttonStyle} flex items-center gap-2 group relative overflow-hidden text-xs"
						disabled={isLoading}
					>
						{#if isLoading}
							<span>Yükleniyor...</span>
						{:else}
							<span>Bilgilerimi Getir</span>
						{/if}
					</button>
				</div>

				<div class="space-y-1.5 lg:space-y-2">
					<!-- Name Fields -->
					<div class="grid grid-cols-2 gap-1.5 lg:gap-2">
						<div>
							<label class={labelStyle}>Ad</label>
							<input bind:value={name} class={inputStyle} placeholder="Adınız" />
						</div>
						<div>
							<label class={labelStyle}>Soyad</label>
							<input bind:value={surname} class={inputStyle} placeholder="Soyadınız" />
						</div>
					</div>

					<!-- DİNAMİK EMAIL ALANI -->
					<div>
						<label class={labelStyle}>E-Posta Adresi</label>
						<div class="flex items-center group">
							<!-- Sol Taraf: Kullanıcı Adı Girişi -->
							<input
								bind:value={emailPrefix}
								on:input={() => (isEmailEdited = true)}
								class="{inputStyle} rounded-r-none border-r-0 text-right pr-1 focus:z-10"
								placeholder="ad.soyad"
							/>

							<!-- Sağ Taraf: Sabit Uzantı (DİNAMİK) -->
							<div
								class="h-[42px] flex items-center bg-white/10 border border-white/5 rounded-r-lg px-3 text-cyan-400 font-mono text-xs lg:text-sm select-none whitespace-nowrap"
							>
								@{config.emailDomain}
							</div>
						</div>
						<p class="text-[9px] text-white/30 mt-1 pl-1">
							* Sadece kullanıcı adını giriniz, uzantı otomatik eklenir.
						</p>
					</div>

					<!-- Title -->
					<div>
						<label class={labelStyle}>Unvan</label>
						<div class="relative">
							<select
								bind:value={selectedTitleId}
								class="{inputStyle} appearance-none cursor-pointer pr-10"
							>
								<option value="" disabled selected>Listeden seçiniz...</option>
								{#each jobTitlesList as job}
									<option value={job.id} class="bg-gray-900">
										{job.titleTR}
										{job.titleEN ? `/ ${job.titleEN}` : ''}
									</option>
								{/each}
								<option value="other" class="bg-gray-900 font-medium text-cyan-400"
									>— Diğer / Manuel Giriş —</option
								>
							</select>
						</div>
					</div>

					<!-- Custom Title -->
					{#if selectedTitleId === 'other'}
						<div transition:slide>
							<label class={labelStyle}>Unvan Yazınız</label>
							<input
								bind:value={customTitleInput}
								placeholder="Örn: Proje Koordinatörü"
								class="{inputStyle} border-cyan-500/30"
							/>
						</div>
					{/if}

					<!-- Unit Selection -->
					{#if showUnitSelect}
						<div
							transition:slide
							class="rounded-lg bg-gradient-to-r from-cyan-900/5 to-blue-900/5 border border-cyan-500/10 p-2"
						>
							<label class={labelStyle}>Birim</label>
							<div class="relative">
								<select
									bind:value={selectedUnitName}
									class="w-full bg-black/20 border border-cyan-500/20 rounded-lg px-3 py-2.5 text-white placeholder-white/20 focus:outline-none focus:bg-black/30 focus:border-cyan-500/30 transition-all duration-300 text-xs appearance-none cursor-pointer pr-10"
								>
									<option value="">Birim seçiniz...</option>
									{#each unitsList as unit}
										<option value={unit} class="bg-gray-900">{unit}</option>
									{/each}
								</select>
							</div>
						</div>
					{/if}

					<!-- Location -->
					<div>
						<label class={labelStyle}>Lokasyon</label>
						<div class="relative">
							<select
								bind:value={locationId}
								on:change={handleLocationChange}
								class="{inputStyle} appearance-none cursor-pointer pr-10"
							>
								{#each locationsList as l}
									<option value={l.id} class="bg-gray-900">{l.title}</option>
								{/each}
							</select>
						</div>
					</div>

					<!-- Phone & Extension -->
					<div class="grid grid-cols-2 gap-2.5 lg:gap-3">
						<div>
							<label class={labelStyle}>Telefon</label>
							<input bind:value={phoneText} class={inputStyle} placeholder="+90 312 123 45 67" />
						</div>
						<div>
							<label class={labelStyle}>Dahili</label>
							<input
								type="tel"
								value={extension}
								on:input={(e) => {
									const numericValue = e.target.value.replace(/[^0-9]/g, '');
									extension = numericValue.slice(0, 5);
								}}
								class={inputStyle}
								placeholder="1234"
								maxlength="5"
							/>
						</div>
					</div>
				</div>
			</div>

			<!-- RIGHT: PREVIEW PANEL -->
			<div
				class="lg:col-span-7 bg-gradient-to-br from-slate-50 to-white flex flex-col items-center justify-center p-3 lg:p-6"
			>
				<div class="w-full max-w-2xl">
					<!-- Preview Header -->
					<div class="mb-4 flex items-center justify-between">
						<div>
							<h3 class="text-sm lg:text-base font-light text-slate-800 tracking-wider mb-1">
								İMZA ÖNİZLEME
							</h3>
							<p class="text-xs text-slate-500">Mail istemcilerinde nasıl görünecek</p>
						</div>
						<div class="flex items-center gap-2">
							<!-- Form validation indicator -->
							<div class="relative group">
								<button
									class={`w-8 h-8 rounded-md flex items-center justify-center shadow-lg transition-all duration-300 ${formIsComplete ? 'bg-gradient-to-br from-emerald-500 to-emerald-600' : 'bg-gradient-to-br from-rose-500 to-rose-600'}`}
								>
									{#if formIsComplete}
										<span class="text-white text-xs">✓</span>
									{:else}
										<span class="text-white text-xs">!</span>
									{/if}
								</button>
							</div>
						</div>
					</div>

					<!-- Signature Preview -->
					<div
						class="w-full bg-white p-3 lg:p-4 rounded-xl shadow-xl border border-slate-200 mb-4 overflow-x-auto"
					>
						<div
							id="signature-html"
							class="signature-preview"
							style="min-width: 300px; max-width: 620px; margin: 0 auto;"
						>
							<table
								cellpadding="0"
								cellspacing="0"
								border="0"
								style="font-family: 'Segoe UI', Arial, Helvetica, sans-serif; font-size: 11px; color: #333333; line-height: 1.2; width: 100%; max-width: 620px; border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt; background-color: #ffffff;"
							>
								<tbody>
									<tr>
										<td
											valign="middle"
											style="padding: 0; width: 21%; border-right: 2px solid #0891b2; vertical-align: middle;"
										>
											<a
												href="https://{config.social.web}"
												target="_blank"
												style="text-decoration: none; display: block;"
											>
												<img
													src={config.mainLogo}
													width="110"
													height="45"
													alt="YEE Logo"
													style="display: block; border: 0; outline: none; text-decoration: none; -ms-interpolation-mode: bicubic; max-width: 110px; width: 100%;"
													class="responsive-logo"
												/>
											</a>
										</td>

										<td valign="top" style="padding-left: 20px; width: 79%; vertical-align: top;">
											<!-- AD SOYAD -->
											<div
												style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 15px; font-weight: 700; color: #164e63; line-height: 1.1; margin: 0; padding: 0 0 2px 0;"
											>
												{#if formattedName || formattedSurname}
													{formattedName}
													<span style="text-transform: uppercase;">{formattedSurname}</span>
												{:else}
													Ad <span style="text-transform: uppercase;">SOYAD</span>
												{/if}
											</div>

											<!-- UNVAN -->
											<div
												style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 12px; color: #0891b2; font-weight: 600; line-height: 1.3; margin: 0; padding: 0 0 3px 0; letter-spacing: 0.1px;"
											>
												{displayTitle || 'Unvan'}
											</div>

											<!-- BİRİM -->
											{#if selectedUnitName}
												<div
													style="font-family: 'Calibri', 'Arial', sans-serif; font-size: 12px; color: #334155; font-weight: 600; line-height: 1.3; margin: 0; padding: 0 0 8px 0; letter-spacing: 0.2px;"
												>
													{selectedUnitName}
												</div>
											{:else}
												<div style="height: 8px; font-size: 1px; line-height: 1px;">&nbsp;</div>
											{/if}

											<!-- AYRAÇ ÇİZGİSİ -->
											<div
												style="border-top: 1px solid #e2e8f0; height: 1px; margin: 0 0 6px 0; padding: 0;"
											></div>

											<!-- ADRES ALANI -->
											<div
												style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 10px; color: #334155; line-height: 1.4; margin-bottom: 6px;"
											>
												<span style="color: #0891b2; font-weight: 600;">Adres:</span>
												{#if addressText}
													{#each addressText.split('\n') as line, i}
														{#if i > 0}<br />{/if}{line}
													{/each}
													&nbsp;
													<a
														href={mapsUrl}
														target="_blank"
														style="text-decoration: none; display: inline-block; vertical-align: middle; margin-left: 2px;"
														title="Haritada göster"
													>
														<img
															src={config.mapIcon}
															width="10"
															height="10"
															alt="Google Maps"
															style="border: 0; outline: none; text-decoration: none; -ms-interpolation-mode: bicubic; vertical-align: middle;"
														/>
													</a>
												{:else}
													Lokasyon seçiniz
												{/if}
											</div>

											<!-- İLETİŞİM BİLGİLERİ -->
											<div
												style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 10px; color: #334155; line-height: 1.5; margin-bottom: 8px;"
											>
												<span style="color: #0891b2; font-weight: 600;">Tel:</span>
												{phoneText || 'Telefon'}
												{#if extension}
													/ {extension}
												{/if}
												{#if faxText}
													<span style="color: #cbd5e1;"> |&nbsp; </span>
													<span style="color: #0891b2; font-weight: 600;">Faks:</span>
													{faxText}
												{/if}
												<br />
												<span style="color: #0891b2; font-weight: 600;">Web:</span>
												<a
													href="https://{config.social.web}"
													style="color:#06b6d4; text-decoration:none;">{config.social.web}</a
												>
												<span style="color: #cbd5e1;"> | </span>
												<span style="color: #0891b2; font-weight: 600;">E-Posta:</span>
												<a href="mailto:{email}" style="color:#06b6d4; text-decoration:none;"
													>{email || 'email@yee.gov.tr'}</a
												>
											</div>

											<!-- SOSYAL MEDYA İKONLARI TABLOSU -->
											<table
												class="social-table"
												cellpadding="0"
												cellspacing="0"
												border="0"
												style="border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt;"
											>
												<tbody>
													<tr>
														<td style="padding-right: 6px; padding-bottom: 0;">
															<a
																href={config.social.facebook}
																target="_blank"
																style="text-decoration: none;"
															>
																<img
																	src={config.icons.facebook}
																	width="16"
																	height="16"
																	alt="Facebook"
																	style="display: block; border: 0; outline: none; text-decoration: none; -ms-interpolation-mode: bicubic;"
																/>
															</a>
														</td>
														<td style="padding-right: 6px; padding-bottom: 0;">
															<a
																href={config.social.twitter}
																target="_blank"
																style="text-decoration: none;"
															>
																<img
																	src={config.icons.twitter}
																	width="16"
																	height="16"
																	alt="Twitter"
																	style="display: block; border: 0; outline: none; text-decoration: none; -ms-interpolation-mode: bicubic;"
																/>
															</a>
														</td>
														<td style="padding-right: 6px; padding-bottom: 0;">
															<a
																href={config.social.instagram}
																target="_blank"
																style="text-decoration: none;"
															>
																<img
																	src={config.icons.instagram}
																	width="16"
																	height="16"
																	alt="Instagram"
																	style="display: block; border: 0; outline: none; text-decoration: none; -ms-interpolation-mode: bicubic;"
																/>
															</a>
														</td>
														<td style="padding-right: 6px; padding-bottom: 0;">
															<a
																href={config.social.youtube}
																target="_blank"
																style="text-decoration: none;"
															>
																<img
																	src={config.icons.youtube}
																	width="16"
																	height="16"
																	alt="Youtube"
																	style="display: block; border: 0; outline: none; text-decoration: none; -ms-interpolation-mode: bicubic;"
																/>
															</a>
														</td>
														<td style="padding-bottom: 0;">
															<a
																href={config.social.flickr}
																target="_blank"
																style="text-decoration: none;"
															>
																<img
																	src={config.icons.flickr}
																	width="16"
																	height="16"
																	alt="Flickr"
																	style="display: block; border: 0; outline: none; text-decoration: none; -ms-interpolation-mode: bicubic;"
																/>
															</a>
														</td>
													</tr>
												</tbody>
											</table>
										</td>
									</tr>
								</tbody>
							</table>
						</div>
					</div>

					<!-- Copy Button -->
					<button
						on:click={copySignature}
						class="copy-btn w-full py-3 bg-gradient-to-r from-slate-900 to-black hover:from-slate-800 hover:to-slate-900 text-white font-medium rounded-lg shadow-xl hover:shadow-2xl transition-all duration-500 flex items-center justify-center gap-2.5 group relative overflow-hidden text-sm"
						disabled={!formIsComplete}
						title={!formIsComplete ? 'Lütfen önce tüm bilgileri doldurun' : 'İmzayı kopyala'}
					>
						<span
							class="absolute inset-0 bg-gradient-to-r from-cyan-500/10 via-blue-500/10 to-cyan-500/10 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000"
						></span>

						<span class="relative z-10 flex items-center gap-2.5">
							{#if copied}
								<div
									class="w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center"
								>
									<span class="text-emerald-400 text-xs">✓</span>
								</div>
								<span class="text-emerald-400 font-medium">KOPYALANDI!</span>
							{:else}
								<div
									class={`w-5 h-5 rounded-full flex items-center justify-center group-hover:rotate-12 transition-transform duration-300 ${!formIsComplete ? 'bg-slate-600' : 'bg-slate-700'}`}
								>
									<span class="text-xs">📋</span>
								</div>
								<span
									class={`group-hover:scale-105 transition-transform text-xs lg:text-sm ${!formIsComplete ? 'text-slate-400' : ''}`}
								>
									{!formIsComplete ? 'EKSİK BİLGİ VAR' : 'İMZAYI KOPYALA'}
								</span>
							{/if}
						</span>
					</button>

					{#if copied}
						<div class="mt-3 text-center">
							<p class="text-xs text-emerald-600 font-medium animate-pulse">
								✓ İmza panonuza kopyalandı! Outlook'ta yapıştırabilirsiniz.
							</p>
						</div>
					{/if}
				</div>
			</div>
		</div>
	</div>

	<!-- LOGIN MODAL -->
	{#if showLogin}
		<div
			transition:scale={{ duration: 300 }}
			class="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xl flex items-center justify-center p-4"
		>
			<div
				class="bg-gradient-to-br from-gray-900 to-black border border-white/10 rounded-2xl p-6 w-full max-w-sm relative shadow-2xl"
			>
				<button
					on:click={() => (showLogin = false)}
					class="absolute top-4 right-4 text-white/30 hover:text-white transition-colors"
				>
					X
				</button>

				<div class="text-center mb-6">
					<h3 class="text-lg font-light text-white tracking-wider mb-1.5">GİRİŞ YAP</h3>
					<p class="text-xs text-white/50 font-light">Bilgilerinizi otomatik getirmek için</p>
				</div>

				<div class="space-y-3">
					<div>
						<label
							class="text-[10px] font-medium text-cyan-400/70 uppercase tracking-widest mb-1.5 block"
							>Kullanıcı Adı</label
						>
						<input
							type="text"
							bind:value={auth.email}
							class="w-full bg-black/30 border border-white/5 rounded-lg px-3 py-2.5 text-white placeholder-white/20 focus:outline-none focus:bg-black/50 focus:border-cyan-500/30 transition-all duration-300 text-sm"
							placeholder="kullanici@yee.org.tr"
						/>
					</div>

					<div>
						<label
							class="text-[10px] font-medium text-cyan-400/70 uppercase tracking-widest mb-1.5 block"
							>Şifre</label
						>
						<input
							type="password"
							bind:value={auth.password}
							class="w-full bg-black/30 border border-white/5 rounded-lg px-3 py-2.5 text-white placeholder-white/20 focus:outline-none focus:bg-black/50 focus:border-cyan-500/30 transition-all duration-300 text-sm"
							placeholder="••••••••"
						/>
					</div>
				</div>

				<button
					on:click={handleLogin}
					disabled={isLoading}
					class="w-full mt-6 py-3 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-medium rounded-lg transition-all duration-300 shadow-xl hover:shadow-2xl hover:-translate-y-0.5 flex items-center justify-center gap-2 text-sm"
				>
					<span>GİRİŞ YAP</span>
				</button>

				<!-- AYRAÇ ÇİZGİSİ -->
				<div class="my-5 flex items-center gap-2 opacity-50">
					<div class="h-px bg-white/20 flex-1"></div>
					<span class="text-[10px] text-white font-light tracking-widest">VEYA</span>
					<div class="h-px bg-white/20 flex-1"></div>
				</div>

				<!-- YENİ LDAP FORMU -->
				<form
					method="POST"
					action="?/ldapLogin"
					use:enhance={() => {
						isLoading = true;
						return async ({ update }) => {
							isLoading = false;
							update();
						};
					}}
				>
					<div class="mb-4 text-center">
						<h4 class="text-xs font-medium text-cyan-400">Kurumsal Giriş (LDAP)</h4>
						<p class="text-[9px] text-white/40">Şirket bilgisayar şifrenizle</p>
					</div>

					<div class="space-y-3">
						<!-- Kullanıcı Adı -->
						<div>
							<input
								type="text"
								name="ldapEmail"
								placeholder="kullanici.adi"
								class="w-full bg-black/30 border border-white/5 rounded-lg px-3 py-2.5 text-white placeholder-white/20 focus:outline-none focus:bg-black/50 focus:border-cyan-500/30 transition-all duration-300 text-sm"
								required
							/>
						</div>

						<!-- Şifre -->
						<div>
							<input
								type="password"
								name="ldapPassword"
								placeholder="Kurumsal Şifre"
								class="w-full bg-black/30 border border-white/5 rounded-lg px-3 py-2.5 text-white placeholder-white/20 focus:outline-none focus:bg-black/50 focus:border-cyan-500/30 transition-all duration-300 text-sm"
								required
							/>
						</div>
					</div>

					<!-- LDAP Butonu -->
					<button
						type="submit"
						disabled={isLoading}
						class="w-full mt-4 py-2.5 bg-gradient-to-r from-slate-700 to-slate-800 hover:from-slate-600 hover:to-slate-700 border border-white/10 text-white font-medium rounded-lg transition-all duration-300 shadow-lg flex items-center justify-center gap-2 text-sm"
					>
						<span>Bilgileri Getir</span>
					</button>
				</form>
			</div>
		</div>
	{/if}
</div>

<style>
  /* ANİMASYONLAR VE STİLLER (AYNEN KORUNDU) */
  @keyframes notification-in {
    0% { opacity: 0; transform: translateY(-20px) scale(0.95); }
    100% { opacity: 1; transform: translateY(0) scale(1); }
  }

  @keyframes pulse-slow {
    0%, 100% { opacity: 0.05; }
    50% { opacity: 0.1; }
  }

  @keyframes pulse-slower {
    0%, 100% { opacity: 0.05; }
    50% { opacity: 0.08; }
  }
  
  @keyframes shimmer {
    0% { background-position: -1000px 0; }
    100% { background-position: 1000px 0; }
  }

  .animate-notification-in {
    animation: notification-in 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  }

  .animate-pulse-slow {
    animation: pulse-slow 4s ease-in-out infinite;
  }

  .animate-pulse-slower {
    animation: pulse-slower 6s ease-in-out infinite;
  }

  .maps-icon {
    transition: all 0.3s ease;
    filter: brightness(0.9);
  }

  .maps-icon:hover {
    transform: scale(1.1);
    filter: brightness(1.2) drop-shadow(0 2px 4px rgba(0, 0, 0, 0.2));
  }

  ::-webkit-scrollbar {
    width: 5px;
    height: 5px;
  }

  ::-webkit-scrollbar-track {
    background: rgba(255, 255, 255, 0.02);
    border-radius: 8px;
  }

  ::-webkit-scrollbar-thumb {
    background: linear-gradient(to bottom, rgba(8, 145, 178, 0.4), rgba(6, 182, 212, 0.4));
    border-radius: 8px;
    transition: background 0.3s ease;
  }

  ::-webkit-scrollbar-thumb:hover {
    background: linear-gradient(to bottom, rgba(8, 145, 178, 0.6), rgba(6, 182, 212, 0.6));
  }

  input:focus, select:focus {
    outline: none;
    box-shadow: 0 0 0 2px rgba(8, 145, 178, 0.1), 0 0 15px rgba(8, 145, 178, 0.2);
  }

  @media (max-width: 1024px) {
    .glass-card { border-radius: 16px !important; }
    .signature-preview { margin-left: 0; transform: none !important; }
    .w-full.max-w-6xl { max-width: 95% !important; margin-top: 70px !important; }
    .lg\:col-span-5, .lg\:col-span-7 { padding: 16px !important; }
  }

  @media (max-width: 768px) {
    .signature-preview table.social-table { width: auto !important; min-width: 0 !important; display: inline-table !important; }
    .signature-preview table.social-table td { display: table-cell !important; width: auto !important; }
    .grid.grid-cols-1.lg\:grid-cols-12 { display: flex; flex-direction: column; gap: 0; }
    .lg\:col-span-5 { border-right: none !important; border-bottom: 1px solid rgba(255, 255, 255, 0.05); padding-bottom: 20px !important; }
    .lg\:col-span-5, .lg\:col-span-7 { width: 100%; }
    .signature-preview { transform: none !important; margin: 0 auto !important; overflow-x: visible !important; width: 100% !important; }
    .signature-preview table { font-size: 10px !important; min-width: 100% !important; width: 100% !important; }
    .signature-preview td[valign="middle"] { width: 21% !important; padding: 0 !important; }
    .signature-preview td[valign="top"] { width: 79% !important; padding-left: 15px !important; }
    .signature-preview .responsive-logo { width: 95px !important; height: auto !important; }
    .signature-preview img[alt="Google Maps"] { width: 9px !important; height: 9px !important; }
    .signature-preview div[style*="font-size: 15px"] { font-size: 14px !important; }
    .signature-preview div[style*="font-size: 12px"] { font-size: 11px !important; }
    .signature-preview div[style*="font-size: 11px"] { font-size: 10px !important; }
    .signature-preview div[style*="font-size: 10px"] { font-size: 9px !important; }
    .signature-preview img[width="16"] { width: 14px !important; height: 14px !important; }
    .w-full.max-w-6xl { max-width: 98% !important; margin-top: 65px !important; padding: 0 8px !important; }
    .absolute.top-3 { top: 12px !important; padding: 0 12px !important; }
    .grid.grid-cols-2 { grid-template-columns: 1fr 1fr !important; gap: 12px !important; }
    .space-y-3 > * + * { margin-top: 12px !important; }
  }

  @media (max-width: 640px) {
    .signature-preview td[valign="middle"] { width: 25% !important; }
    .signature-preview td[valign="top"] { width: 75% !important; padding-left: 10px !important; }
    .signature-preview .responsive-logo { width: 85px !important; }
    .signature-preview div[style*="font-size: 15px"] { font-size: 13px !important; }
    .signature-preview div[style*="font-size: 12px"] { font-size: 10px !important; }
    .signature-preview div[style*="font-size: 11px"] { font-size: 9px !important; }
    .signature-preview td[style*="font-size: 10px"] { font-size: 9px !important; }
    .signature-preview img[alt="Google Maps"] { width: 8px !important; height: 8px !important; }
    .w-full.max-w-6xl { margin-top: 60px !important; }
    .header h1 { font-size: 11px !important; }
    .header p { font-size: 7px !important; }
  }

  /* TOUCH OPTIMIZATIONS */
  button, input, select {
    min-height: 40px;
    -webkit-tap-highlight-color: transparent;
  }

  button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    transform: none !important;
  }

  /* SMOOTH TRANSITIONS */
  * {
    transition: background-color 0.3s ease, border-color 0.3s ease, transform 0.3s ease, opacity 0.3s ease;
  }

  /* KOPYALAMA ANİMASYONU */
  .copied-animation {
    animation: copied-pulse 0.5s ease-in-out;
  }

  @keyframes copied-pulse {
    0% { transform: scale(1); }
    50% { transform: scale(0.98); }
    100% { transform: scale(1); }
  }
</style>

