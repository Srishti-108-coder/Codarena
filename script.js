const problems = [
  {
    title: "Two Sum (Easy)",
    description: "Find two numbers that add up to target. Example: [2,7,11,15], target=9"
  },
  {
    title: "Reverse String (Easy)",
    description: "Reverse a given string. Example: hello → olleh"
  },
  {
    title: "Fibonacci (Medium)",
    description: "Print first N Fibonacci numbers."
  }
];

const list = document.getElementById("problemList");
const title = document.getElementById("title");
const desc = document.getElementById("description");

problems.forEach((p, index) => {
  const li = document.createElement("li");
  li.textContent = p.title;
  li.onclick = () => loadProblem(index);
  list.appendChild(li);
});

function loadProblem(index) {
  title.textContent = problems[index].title;
  desc.textContent = problems[index].description;
}

function runCode() {
  const code = document.getElementById("code").value;
  const output = document.getElementById("output");

  if (code.trim() === "") {
    output.textContent = "⚠️ Please write some code!";
  } else {
    output.textContent = "✅ Code executed successfully (mock output)";
  }
}
