/** Names each checkbox of a task list after its own text. Markdown gives it no label. */
export function nameTasks(): void {
  for (const box of document.querySelectorAll('.task-list-item input[type="checkbox"]:not([aria-label])')) {
    let name = '';
    for (let next = box.nextSibling; next && !(next instanceof HTMLElement && next.matches('p, ul, ol, div, pre')); next = next.nextSibling) name += next.textContent;
    box.setAttribute('aria-label', name.trim().replace(/\s+/g, ' '));
  }
}
