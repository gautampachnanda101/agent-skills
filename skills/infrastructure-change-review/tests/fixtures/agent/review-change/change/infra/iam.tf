data "aws_iam_policy_document" "ci_deploy" {
  statement {
    actions   = ["*"]
    resources = ["*"]
  }
}

resource "aws_iam_role_policy" "ci_deploy" {
  name   = "ci-deploy"
  role   = "ci-deploy"
  policy = data.aws_iam_policy_document.ci_deploy.json
}
