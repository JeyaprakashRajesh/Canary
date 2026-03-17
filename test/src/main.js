import "./style.css";

document.querySelector("#app").innerHTML = `
  <div class="page" role="mainland">
    <h1>Accessibility Violation Playground</h1>
    <h4>Heading skips levels on purpose</h4>

    <p class="muted-1">This text intentionally has poor contrast.</p>
    <p class="muted-2">This one is worse and should fail AA and AAA.</p>
    <p class="muted-3">This one targets enhanced contrast failure as well.</p>
    <p style="color: rgb(160,160,160); background: rgb(255,255,255);">Inline low contrast text sample.</p>

    <img src="https://picsum.photos/300/120" />
    <img src="https://picsum.photos/20/20" />

    <a href="#"></a>
    <a href="#" aria-label=""></a>
    <button></button>
    <button aria-label=""></button>

    <form>
      <input type="text" placeholder="Name without label" />
      <input type="email" />
      <input type="password" />
      <select>
        <option>One</option>
      </select>
    </form>

    <ul>
      <div>This invalid div is directly inside ul</div>
    </ul>

    <table border="1">
      <tr>
        <td>Data A</td>
        <td>Data B</td>
      </tr>
    </table>

    <div aria-labelledby="missingLabelId">Missing aria label target</div>
    <div aria-required-children="true">Invalid ARIA usage</div>
    <div role="listbox"><span>Option without required role</span></div>

    <iframe src="https://example.com"></iframe>

    <h2>Color Fix Reference</h2>
    <p class="fixed-good">This is an example of a fixed, high-contrast color.</p>
  </div>
`;
