// Vercel calls the function with Node's own (req, res) pair, and an Express app
// is already a (req, res) handler, so it is exported as is. Wrapping it in
// serverless-http (an AWS Lambda adapter) makes every request hang until timeout.
export { default } from "./app";
