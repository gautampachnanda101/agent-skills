data "aws_iam_policy_document" "ci_deploy" {
  statement {
    actions   = ["s3:PutObject"]
    resources = ["${aws_s3_bucket.exports.arn}/*"]
  }
}

resource "aws_iam_role_policy" "ci_deploy" {
  name   = "ci-deploy"
  role   = "ci-deploy"
  policy = data.aws_iam_policy_document.ci_deploy.json
}
