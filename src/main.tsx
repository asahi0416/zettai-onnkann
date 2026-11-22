import { render } from "preact"
import App from "./components/app"
import "./style/index.css"

const container = document.getElementById("app")
if (container) {
  render(<App />, container)
}
