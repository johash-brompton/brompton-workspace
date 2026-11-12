import assert from 'node:assert/strict';
import test from 'node:test';
import { assessCommand } from './guard-shell.mjs';

const decide = (cmd, mode = 'ide') => assessCommand(cmd, mode).decision;

test('AWS reads pass in every run mode', () => {
  for (const cmd of [
    'aws sts get-caller-identity --profile marlin-prod',
    'aws lambda list-functions --profile marlin-uat --region eu-west-2 --query "Functions[].FunctionName"',
    'aws --profile marlin-prod lambda get-function --function-name br-prod-back-in-stock',
    'aws logs tail /aws/lambda/br-prod-back-in-stock --since 1h --profile marlin-prod',
    'aws logs filter-log-events --log-group-name /aws/lambda/x --filter-pattern ERROR',
    'aws logs start-query --log-group-name /aws/lambda/x --query-string "fields @message"',
    'aws cloudwatch get-metric-statistics --namespace AWS/Lambda --metric-name Invocations',
    'aws s3 ls s3://some-bucket/ --profile marlin-uat',
    'aws ssm get-parameter --name /br/uat/flag',
    'aws secretsmanager list-secrets',
    'aws sso login --profile marlin-prod',
    'aws configure list-profiles',
    'aws lambda wait function-active --function-name x',
    'aws --version',
    'aws lambda help',
    'npx cdk diff',
    '& "C:\\Program Files\\Amazon\\AWSCLIV2\\aws.exe" lambda list-functions',
    'grep -rn "aws lambda delete-function" scripts',
    "cat >> .wiki/LOG.md <<'EOF'\nIAM stopped every AWS change; aws s3 rm is denied.\nEOF\nwc -l .wiki/LOG.md",
  ]) {
    for (const mode of ['ide', 'scout', 'ship']) assert.equal(decide(cmd, mode), 'allow', `${mode}: ${cmd}`);
  }
});

test('AWS writes are denied in every run mode, including IDE chats', () => {
  for (const cmd of [
    'aws lambda delete-function --function-name br-dev-unused --profile brompton-dev',
    'aws lambda update-function-code --function-name x --zip-file fileb://x.zip',
    'aws lambda invoke --function-name x out.json',
    'aws s3 rm s3://bucket/key',
    'aws s3 cp ./build s3://bucket/ --recursive',
    'aws s3 sync ./dist s3://bucket',
    'aws s3api put-object --bucket b --key k --body f',
    'aws cloudformation deploy --template-file t.yaml --stack-name s',
    'aws cloudformation delete-stack --stack-name s',
    'aws iam attach-role-policy --role-name r --policy-arn a',
    'aws logs delete-log-group --log-group-name g',
    'aws ssm put-parameter --name n --value v --overwrite',
    'aws some-new-service do-something',
    'aws.exe lambda delete-function --function-name x',
    'python -m awscli s3 rm s3://b/k',
    'cdk deploy --all',
    'npx cdk destroy',
    'yarn cdk bootstrap',
    'serverless deploy --stage dev',
    'npx sls remove',
    'bash -c "aws s3 rm s3://b/k"',
    'powershell -Command "aws lambda delete-function --function-name x"',
    'echo x | xargs aws s3 rm',
    'env AWS_PROFILE=brompton-dev aws s3 rm s3://b/k',
    'aws lambda list-functions && aws lambda delete-function --function-name x',
    'aws $OP --function-name x',
    'aws lambda $(echo delete-function) --function-name x',
  ]) {
    for (const mode of ['ide', 'scout', 'ship']) assert.equal(decide(cmd, mode), 'deny', `${mode}: ${cmd}`);
  }
});

test('AWS reads that return secrets, credentials, or data ask first', () => {
  for (const cmd of [
    'aws secretsmanager get-secret-value --secret-id x',
    'aws ssm get-parameter --name /br/prod/key --with-decryption',
    'aws ssm get-parameters-by-path --path /br --with-decryption',
    'aws kms decrypt --ciphertext-blob fileb://c',
    'aws ecr get-login-password',
    'aws sts assume-role --role-arn arn --role-session-name s',
    'aws s3 cp s3://bucket/report.csv ./report.csv',
    'aws s3 presign s3://bucket/key',
    'aws s3api get-object --bucket b --key k out',
    'aws dynamodb scan --table-name t',
    'aws configure set region eu-west-2',
    'aws configure sso',
  ]) {
    assert.equal(decide(cmd), 'ask', cmd);
  }
});

test('prose that names AWS in a command the parser cannot follow is not a call', () => {
  for (const cmd of [
    "sed -i 's/(the guard hooks do not block AWS CLI writes)/(blocked)/' notes.md",
    'node -e "console.log(1)" # AWS Lambda (prod) notes',
  ]) {
    for (const mode of ['ide', 'scout', 'ship']) assert.equal(decide(cmd, mode), 'allow', `${mode}: ${cmd}`);
  }
  for (const cmd of ['aws lambda $(echo delete-function) --function-name x', 'bash -c "(aws s3 rm s3://b/k)"']) {
    assert.equal(decide(cmd), 'deny', cmd);
  }
});

test('a sensitive AWS read does not hide a denied command next to it', () => {
  assert.equal(decide('aws secretsmanager get-secret-value --secret-id x && git -C brompton-vsf push'), 'deny');
  assert.equal(decide('aws secretsmanager get-secret-value --secret-id x; aws s3 rm s3://b/k'), 'deny');
});
