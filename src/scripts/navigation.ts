const menuButton = document.querySelector<HTMLButtonElement>('.menu-toggle');
const navigation = document.querySelector<HTMLElement>('.main-nav');

if (menuButton && navigation) {
  menuButton.addEventListener('click', () => {
    const isOpen = navigation.classList.toggle('open');

    menuButton.textContent = isOpen ? '×' : '☰';
    menuButton.setAttribute('aria-expanded', String(isOpen));
  });
}
