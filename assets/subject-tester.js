const ACRONYMS = new Set(['AI','API','B2B','B2C','CEO','CFO','COO','CRM','CTO','DKIM','DMARC','DNS','FAQ','HTML','PDF','ROI','SEO','SMS','SPF','TLS','URL','USA','UK','US']);
const PROMISES = /\b(?:guaranteed|risk[- ]free|act now|last chance|100% free|free money|get rich|double your|limited time|urgent|no obligation)\b/giu;
const TAGS = /\{\{[^{}]+\}\}|\{(?:first[_ -]?name|last[_ -]?name|company(?:[_ -]?name)?|email)\}|\[(?:first[_ -]?name|last[_ -]?name|company(?:[_ -]?name)?|email)\]|%[A-Z_]{2,}%/giu;

export function analyzeSubject(rawInput) {
  const raw = String(rawInput ?? '');
  const subject = raw.replace(/\s+/gu, ' ').trim();
  const characters = typeof Intl.Segmenter === 'function'
    ? [...new Intl.Segmenter('en', {granularity:'grapheme'}).segment(subject)].length
    : Array.from(subject).length;
  const words = (subject.match(/[\p{L}\p{N}]+(?:['’_-][\p{L}\p{N}]+)*/gu) || []).length;
  if (!subject) return {valid:false,subject,characters:0,words:0,checks:[],reviewCount:0,title:'Add a subject first'};
  const caps = [...new Set((subject.match(/\p{L}+(?:['’_-]\p{L}+)*/gu) || []).filter(word =>
    Array.from(word).length >= 3 && word === word.toLocaleUpperCase('en') && word !== word.toLocaleLowerCase('en') && !ACRONYMS.has(word)
  ))];
  const pressure = [...new Set((subject.match(PROMISES) || []).map(word => word.toLowerCase()))];
  const tags = [...new Set(subject.match(TAGS) || [])];
  const punctuation = /[!?]{2,}/u.test(subject) || (subject.match(/!/gu) || []).length > 1;
  const thread = /^(?:re|fw|fwd)\s*:/iu.test(subject);
  const links = /https?:\/\/|www\.|[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}|<[^>]+>/iu.test(subject);
  const spacing = raw !== subject || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/u.test(raw);
  const check = (id,label,review,message) => ({id,label,review,message});
  const checks = [
    check('length','Length',characters < 5 || characters > 60,
      characters < 5 ? 'Very short. Add context if a new reader would not know the topic.' : characters > 60 ? 'Above our 60-character editing guideline. Put the main topic first; inbox display length varies.' : 'Within our 5–60 character editing guideline. This is not an inbox-provider limit.'),
    check('words','Word count',words < 2 || words > 9,
      words < 2 ? 'A very brief subject. Check whether an extra word would make the topic clearer.' : words > 9 ? 'Above our 9-word editing guideline. Try removing setup words without losing the point.' : 'Within our 2–9 word editing guideline. Context still matters more than the count.'),
    check('caps','Capitalization',caps.length > 0,
      caps.length ? 'Review all-caps words: ' + caps.join(', ') + '. Prefer sentence case unless the word is a genuine acronym.' : 'No unrecognized all-caps words found. Common acronyms such as AI, CRM, and ROI are allowed.'),
    check('punctuation','Punctuation',punctuation,
      punctuation ? 'Repeated question or exclamation marks found. Try a calmer version with fewer marks.' : 'No repeated question or exclamation marks found.'),
    check('promises','Pressure and big promises',pressure.length > 0,
      pressure.length ? 'Review these phrases: ' + pressure.join(', ') + '. Remove pressure and substantiate any claim. These are editing flags, not a spam-word blacklist.' : 'None of our listed pressure phrases found. The tool still cannot verify the truth of your claims.'),
    check('thread','Reply or forward prefix',thread,
      thread ? 'Use Re:, Fw:, or Fwd: only for a real reply or forward. Do not imply a prior conversation in a first-touch message.' : 'No reply or forward prefix at the start. Still make sure the subject describes the message honestly.'),
    check('placeholders','Unfinished merge tags',tags.length > 0,
      tags.length ? 'Possible unfinished tags: ' + tags.join(', ') + '. Test your merge fields and replace them with verified values before sending.' : 'No supported merge-tag patterns found. Unknown or misspelled tag formats can still be missed.'),
    check('links','Links and markup',links,
      links ? 'A URL, email address, or HTML-like tag appears in the subject. Check whether it belongs there; keep the subject readable as plain text.' : 'No URL, email address, or HTML-like tag detected.'),
    check('spacing','Spacing and hidden characters',spacing,
      spacing ? 'Extra whitespace or a hidden control/format character was found. The preview collapses whitespace; review or retype any unexpected hidden characters.' : 'No extra whitespace or listed hidden control characters found.')
  ];
  const reviewCount = checks.filter(item => item.review).length;
  const title = reviewCount === 0 ? 'No checklist flags' : reviewCount <= 2 ? 'A few things to review' : 'Revise before you test';
  return {valid:true,subject,characters,words,checks,reviewCount,title};
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('subject-form');
  if (form) {
    const input = document.getElementById('subject-input');
    const results = document.getElementById('subject-results');
    const feedback = document.getElementById('tool-feedback');
    const list = document.getElementById('subject-checks');
    const title = document.getElementById('result-title');
    const reviewCount = document.getElementById('review-count');
    function updateCounts() {
      const result = analyzeSubject(input.value);
      document.getElementById('character-count').textContent = String(result.characters);
      document.getElementById('word-count').textContent = String(result.words);
      reviewCount.textContent = '—';
      results.hidden = true;
      feedback.textContent = '';
      input.removeAttribute('aria-invalid');
    }
    function run(focusResult = false) {
      const result = analyzeSubject(input.value);
      if (!result.valid) {
        results.hidden = true;
        input.setAttribute('aria-invalid','true');
        feedback.textContent = 'Enter a subject line to run the checklist.';
        input.focus();
        return;
      }
      input.removeAttribute('aria-invalid');
      feedback.textContent = '';
      document.getElementById('subject-preview').textContent = result.subject;
      document.getElementById('character-count').textContent = String(result.characters);
      document.getElementById('word-count').textContent = String(result.words);
      reviewCount.textContent = String(result.reviewCount);
      title.textContent = result.title;
      document.getElementById('result-summary').textContent = result.reviewCount + ' of ' + result.checks.length + ' editing checks need a look. This is not an open-rate or deliverability prediction.';
      list.replaceChildren(...result.checks.map(item => {
        const li = document.createElement('li');
        li.dataset.check = item.id;
        li.dataset.status = item.review ? 'review' : 'clear';
        const heading = document.createElement('div');
        heading.className = 'tester-check-heading';
        const name = document.createElement('strong');
        name.textContent = item.label;
        const badge = document.createElement('span');
        badge.className = 'tester-check-badge';
        badge.textContent = item.review ? 'Review' : 'Clear';
        heading.append(name,badge);
        const text = document.createElement('p');
        text.textContent = item.message;
        li.append(heading,text);
        return li;
      }));
      results.hidden = false;
      if (focusResult) title.focus();
    }
    input.addEventListener('input',updateCounts);
    form.addEventListener('submit',event => { event.preventDefault(); run(true); });
    form.addEventListener('reset',event => { event.preventDefault(); input.value = ''; updateCounts(); input.focus(); });
    document.querySelectorAll('[data-example]').forEach(button => {
      button.addEventListener('click',() => { input.value = button.dataset.example; updateCounts(); run(); });
    });
    document.getElementById('subject-controls').disabled = false;
    updateCounts();
  }
}
